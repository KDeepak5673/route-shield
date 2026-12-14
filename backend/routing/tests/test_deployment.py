from unittest.mock import patch

import pytest
from django.core.cache import caches
from django.core.exceptions import ImproperlyConfigured
from django.test import override_settings
from redis.exceptions import ConnectionError as RedisConnectionError
from rest_framework.exceptions import Throttled

from config.production import production_cache, validate_production
from routing import limits
from routing.services.weather import WeatherService
from routing.services.weather_client import WeatherClient
from routing.tests.test_corridor_forecast import full

HOST = "api.example.test"
ORIGIN = "https://client.example.test"


def test_render_requires_explicit_credentials_and_exact_domains():
    args = ["abcdefghijklm" * 5, False, [HOST], [ORIGIN], "test-only"]
    validate_production(*args)
    for index, bad in [
        (0, ""),
        (0, "x" * 60),
        (1, True),
        (2, []),
        (2, ["*"]),
        (2, [".example.test"]),
        (3, []),
        (3, ["https://*.example.test"]),
        (3, [ORIGIN + "/"]),
        (3, ["http://client.example.test"]),
        (4, ""),
    ]:
        invalid = args.copy()
        invalid[index] = bad
        with pytest.raises(ImproperlyConfigured):
            validate_production(*invalid)


def test_private_cache_uses_distinct_namespaces_and_bounded_timeouts(settings):
    config = production_cache(
        "rediss://cache.example.test:6379/0", settings.CACHES["default"]
    )
    assert config["limits"]["KEY_PREFIX"] != config["default"]["KEY_PREFIX"]
    assert config["default"]["BACKEND"].endswith("RedisCache")
    assert config["limits"]["OPTIONS"]["socket_timeout"] == 2
    with pytest.raises(ImproperlyConfigured):
        production_cache("https://cache.example.test", settings.CACHES["default"])


@override_settings(
    DEBUG=False,
    ALLOWED_HOSTS=[HOST],
    CORS_ALLOWED_ORIGINS=[ORIGIN],
    SECURE_SSL_REDIRECT=True,
    SECURE_PROXY_SSL_HEADER=("HTTP_X_FORWARDED_PROTO", "https"),
)
def test_health_and_proxy_headers(client):
    path = "/api/v1/health/"
    assert client.get(path, HTTP_HOST=HOST).status_code == 301
    client.defaults.update(HTTP_HOST=HOST, HTTP_X_FORWARDED_PROTO="https")
    with patch("httpx.get") as get:
        response = client.get(path, HTTP_ORIGIN=ORIGIN)
        assert response.status_code == 200 and response.json()["status"] == "healthy"
        assert response["Access-Control-Allow-Origin"] == ORIGIN
        assert client.get(path, HTTP_HOST="other.example.test").status_code == 400
        assert not client.get(path, HTTP_ORIGIN=ORIGIN + ".invalid").has_header(
            "Access-Control-Allow-Origin"
        )
        get.assert_not_called()


@pytest.fixture
def demo(settings):
    settings.ON_RENDER = True
    settings.CACHES = production_cache(None, settings.CACHES["default"])
    caches["limits"].clear()
    with patch("routing.limits.time", autospec=True) as clock:
        clock.time.return_value = 1201
        yield
    caches["limits"].clear()


@pytest.mark.parametrize(
    ("path", "allowed"),
    [("locations/search", 30), ("trips/analyze", 4), ("weather/corridor", 10)],
)
def test_public_allowances_ignore_untrusted_forwarded_addresses(
    demo, client, path, allowed
):
    url = "/api/v1/" + path + "/"

    def call(url, **kwargs):
        if path.startswith("locations"):
            return client.get(url, **kwargs)
        return client.post(url, data={}, content_type="application/json", **kwargs)

    with patch("httpx.get") as get:
        for i in range(allowed):
            assert call(url, HTTP_X_FORWARDED_FOR=f"192.0.2.{i}").status_code == 400
        limited = call(url)
        assert limited.status_code == 429 and limited["Retry-After"] == "59"
        get.assert_not_called()


def test_weather_budget_counts_unique_cache_misses_before_dispatch(demo):
    point = (40.0, -100.0)
    with patch.object(WeatherClient, "fetch_batch", return_value=[full()]) as fetch:
        WeatherService.get_forecasts([point, point])
        limits.provider_budget("weather", 499)
        forecasts, _ = WeatherService.get_forecasts([point])
        assert point in forecasts
        with pytest.raises(Throttled):
            WeatherService.get_forecasts([(42.0, -101.0)])
        fetch.assert_called_once()


def test_shared_budget_and_busy_worker_fail_closed_but_health_stays_available(
    demo, client
):
    with patch("routing.limits.reserve", side_effect=RedisConnectionError("private")):
        response = client.get("/api/v1/locations/search/?q=Denver")
        assert response.status_code == 503 and b"private" not in response.content
    with limits._heavy:
        response = client.post("/api/v1/trips/analyze/")
        assert response.status_code == 429 and response["Retry-After"] == "3"
        assert client.get("/api/v1/health/").status_code == 200


def test_here_budget_spans_clients_and_resets_on_window_boundary(
    demo, client, settings
):
    settings.HERE_API_KEY = "test-only"
    with patch("httpx.get") as get:
        limits.provider_budget("here", 60)
        response = client.get(
            "/api/v1/locations/geocode/?q=Denver", REMOTE_ADDR="192.0.2.15"
        )
        assert response.status_code == 429 and response["Retry-After"] == "59"
        get.assert_not_called()
        limits.time.time.return_value = 1260
        limits.provider_budget("here", 1)
        assert caches["limits"].get("here:0") == 61
