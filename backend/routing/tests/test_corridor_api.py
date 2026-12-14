from datetime import timedelta
from unittest.mock import patch

import pytest
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from routing.exceptions import ProviderUnavailable
from routing.services.directions import DirectionsService
from routing.services.weather_client import WeatherClient
from routing.tests.risk_fixtures import make_risk_route
from routing.tests.test_corridor_forecast import POINTS, START, full
from routing.tests.test_weather import make_forecast

URL = "/api/v1/weather/corridor/"


@pytest.fixture
def client():
    cache.clear()
    with (
        patch.object(WeatherClient, "fetch_batch") as fetch,
        patch.object(DirectionsService, "get_routes") as directions,
    ):
        yield APIClient(), fetch, directions
    cache.clear()


def test_common_time_schema_and_no_routing(client):
    api, fetch, directions = client
    fetch.return_value = [full(), full()]
    with patch(
        "routing.views.timezone.now", return_value=START + timedelta(minutes=58)
    ):
        response = api.post(URL, {"points": POINTS}, format="json")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "COMPLETE" and data["sample_count"] == 2
    assert data["reference_time"] == data["timestamps"][0] == START.isoformat()
    assert data["source"] == "Open-Meteo" and data["generated_at"]
    assert data["step_hours"] == 1 and data["horizon_hours"] == 48
    assert len(data["timestamps"]) == 49
    assert data["units"] == {
        "wind_mph": "mph",
        "rain_in_per_hour": "in/hr",
        "snow_in_per_hour": "in/hr",
    }
    for p in data["points"]:
        assert p["snow_in_per_hour"] == [0] * 49
        assert "timestamps" not in p and p["fetched_at"]
        for field in data["units"]:
            assert len(p[field]) == 49
            assert data["coverage"][field]["percent"] == [100] * 49
    directions.assert_not_called()
    fetch.assert_called_once()


def test_partial_and_provider_timeout(client):
    api, fetch, _ = client
    fetch.side_effect = ProviderUnavailable("sensitive details")
    body = {"points": POINTS[:1]}
    response = api.post(URL, body, format="json")
    assert response.status_code == 200
    assert response.json()["status"] == "UNAVAILABLE"
    assert b"sensitive" not in response.content
    fetch.side_effect = None
    fetch.return_value = [make_forecast()]
    with patch("routing.views.timezone.now", return_value=START):
        data = api.post(URL, body, format="json").json()
    assert data["status"] == "PARTIAL" and data["warnings"]
    assert data["coverage"]["wind_mph"]["valid_counts"] == [1] * 3 + [0] * 46


@pytest.mark.parametrize(
    "points",
    [
        [],
        None,
        [{"id": str(i), "lat": 0, "lng": i} for i in range(121)],
        [POINTS[0], dict(POINTS[1], id="a")],
        [POINTS[0], dict(POINTS[0], id="b", lat=39.123457)],
        *[
            [dict(POINTS[0], **change)]
            for change in (
                {"lat": 91},
                {"lng": -181},
                {"lat": True},
                {"lat": "NaN"},
                {"lng": None},
                {"id": 5},
                {"id": ""},
                {"id": "x" * 65},
                {"id": "a/b"},
                {"url": "unsupported"},
            )
        ],
    ],
)
def test_invalid_before_fetch(client, points):
    api, fetch, _ = client
    assert api.post(URL, {"points": points}, format="json").status_code == 400
    fetch.assert_not_called()


def test_no_query_or_horizon_override_and_rate_limit(client):
    api, fetch, _ = client
    for i in range(10):
        body = {"points": POINTS}
        if i % 2:
            body["horizon_hours"] = 100
        assert (
            api.post(
                URL if i % 2 else URL + "?apikey=x", body, format="json"
            ).status_code
            == 400
        )
    limited = api.post(URL, {"points": POINTS}, format="json")
    assert limited.status_code == 429 and limited["Retry-After"]
    fetch.assert_not_called()


def test_assessment_survives_sampling_failure_and_is_independent(client):
    api, fetch, directions = client
    departure = timezone.now() + timedelta(hours=1)

    def routes(**kwargs):
        return {"routes": [make_risk_route(departure=departure)], "warnings": []}

    directions.side_effect = routes
    fetch.side_effect = lambda batch: [
        full(departure.replace(minute=0, second=0, microsecond=0)) for _ in batch
    ]
    payload = {
        "origin": {"name": "Origin", "lat": 40, "lng": -100},
        "destination": {"name": "Destination", "lat": 40, "lng": -99},
        "departure_time": departure.isoformat(),
        "load_weight_lb": 35000,
        "checkpoint_interval_miles": 25,
    }

    def analyze():
        response = api.post("/api/v1/trips/analyze/", payload, format="json")
        assert response.status_code == 200
        return response.json()

    original = analyze()
    descriptor = original["forecast_corridor"]
    assert descriptor["status"] == "AVAILABLE"
    assert descriptor["points"][0]["route_ids"] == ["test-risk-route"]
    fetch.assert_called_once()
    assert len(fetch.call_args.args[0]) == original["routes"][0]["checkpoint_count"]
    with patch("routing.views.sample_corridor", side_effect=ValueError("internal")):
        fallback = analyze()
    assert fallback["forecast_corridor"]["status"] == "UNAVAILABLE"
    assert "Forecast corridor is unavailable." in fallback["warnings"]
    assert original["recommendation"] == fallback["recommendation"]
    assert original["routes"] == fallback["routes"]
    assert (
        api.post(URL, {"points": descriptor["points"]}, format="json").status_code
        == 200
    )
    assert directions.call_count == 2


def test_oversize_body_invalid_membership_and_nonfinite_coordinate(client):
    api, fetch, _ = client
    assert (
        api.post(
            URL, {"points": [dict(POINTS[0], id="x" * 131072)]}, format="json"
        ).status_code
        == 413
    )
    for ids in [[1], ["id"] * 4]:
        assert (
            api.post(
                URL, {"points": [dict(POINTS[0], route_ids=ids)]}, format="json"
            ).status_code
            == 400
        )
    assert (
        api.post(
            URL,
            b'{"points":[{"id":"x","lat":1e999,"lng":0}]}',
            content_type="application/json",
        ).status_code
        == 400
    )
    fetch.assert_not_called()
