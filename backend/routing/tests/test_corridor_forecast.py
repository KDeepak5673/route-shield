import json
from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import pytest
from django.core.cache import cache
from django.test import override_settings

from routing.exceptions import ProviderUnavailable
from routing.services.corridor_forecast import corridor_forecast
from routing.services.weather_client import WeatherClient
from routing.tests.test_weather import make_forecast

START = datetime(2027, 1, 1, 10, tzinfo=UTC)
POINTS = [
    {"id": "a", "lat": 39.123456, "lng": -105},
    {"id": "b", "lat": 40, "lng": -104},
]


def full(start=START):
    data = make_forecast()
    data["hourly"] = {name: [values[0]] * 49 for name, values in data["hourly"].items()}
    data["hourly"]["time"] = [int(start.timestamp()) + i * 3600 for i in range(49)]
    return data


@pytest.fixture(autouse=True)
def isolate():
    cache.clear()
    yield
    cache.clear()


@patch.object(WeatherClient, "fetch_batch")
def test_exact_hours_and_partial_coverage(fetch):
    data = make_forecast()
    data["hourly"]["wind_speed_10m"][1] = None
    fetch.return_value = [data, full()]
    result = corridor_forecast(POINTS, START + timedelta(minutes=59))
    assert result["status"] == "PARTIAL"
    assert result["reference_time"] == START.isoformat()
    assert result["timestamps"] == [
        (START + timedelta(hours=h)).isoformat() for h in range(49)
    ]
    a, b = result["points"]
    assert a["lat"] == POINTS[0]["lat"]
    assert a["wind_mph"][0] == pytest.approx(20)
    assert a["wind_mph"][1] is None and a["wind_mph"][3] is None
    assert a["rain_in_per_hour"][1] == pytest.approx(0.4)
    assert a["snow_in_per_hour"][:3] == pytest.approx([0, 1, 2])
    assert b["wind_mph"][-1] == pytest.approx(20)
    assert result["coverage"]["wind_mph"]["valid_counts"][:4] == [2, 1, 2, 1]
    assert result["coverage"]["rain_in_per_hour"]["percent"][:4] == [100, 100, 100, 50]
    fetch.assert_called_once_with([(39.12346, -105), (40, -104)])


@patch.object(WeatherClient, "fetch_batch")
def test_bad_values_are_independent_and_json_safe(fetch):
    data = full()
    data["hourly_units"]["snowfall"] = "unknown"
    data["hourly"]["wind_speed_10m"][:4] = [-1, float("inf"), float("nan"), True]
    data["hourly"]["showers"][4] = None
    data["hourly"]["rain"][5] = -1
    fetch.return_value = [data]
    result = corridor_forecast(POINTS[:1], START)
    json.dumps(result, allow_nan=False)
    p = result["points"][0]
    assert p["snow_in_per_hour"] == [None] * 49
    assert p["wind_mph"][:4] == [None] * 4
    assert p["wind_mph"][4] == pytest.approx(20)
    assert p["rain_in_per_hour"][:4] == pytest.approx([0.1] * 4)
    assert p["rain_in_per_hour"][4:6] == [None, None]


@patch.object(WeatherClient, "fetch_batch")
def test_no_nearest_hour_substitution(fetch):
    data = full()
    data["hourly"]["time"].pop(2)
    fetch.return_value = [full(START + timedelta(minutes=30)), data]
    result = corridor_forecast(POINTS, START)
    assert result["status"] == "UNAVAILABLE"
    assert all(p["wind_mph"] == [None] * 49 for p in result["points"])


@override_settings(WEATHER_BATCH_SIZE=25, WEATHER_MAX_WORKERS=3)
@patch.object(WeatherClient, "fetch_batch")
def test_full_budget_reuses_raw_cache_across_refresh_and_renaming(fetch):
    points = [{"id": str(i), "lat": 30, "lng": i} for i in range(120)]
    fetch.side_effect = lambda batch: [full() for _ in batch]
    data = corridor_forecast(points, START)
    assert data["status"] == "COMPLETE"
    assert sorted(len(call.args[0]) for call in fetch.call_args_list) == [
        20,
        25,
        25,
        25,
        25,
    ]
    points[0]["id"] = "changed"
    refreshed = corridor_forecast(points, START + timedelta(hours=1))
    assert refreshed["points"][0]["id"] == "changed"
    assert refreshed["coverage"]["wind_mph"]["valid_counts"][-1] == 0
    assert fetch.call_count == 5


@override_settings(WEATHER_BATCH_SIZE=1)
@patch.object(WeatherClient, "fetch_batch")
def test_failed_batches_are_retried_without_losing_cached_locations(fetch, caplog):
    def partial(batch):
        if batch[0][0] == 40:
            raise ProviderUnavailable("private provider details")
        return [full()]

    fetch.side_effect = partial
    data = corridor_forecast(POINTS, START)
    assert "private provider details" in caplog.text
    assert "private" not in json.dumps(data)
    assert data["status"] == "PARTIAL"
    assert data["points"][1]["fetched_at"] is None
    fetch.side_effect = None
    fetch.return_value = [full()]
    assert corridor_forecast(POINTS, START)["status"] == "COMPLETE"
    assert fetch.call_count == 3
