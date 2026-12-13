import pytest

from routing.constants import RiskLevel
from routing.services.risk import (
    RiskService,
    classify_rain,
    classify_snow,
    classify_wind,
)


@pytest.mark.parametrize(
    ("wind", "expected"),
    [
        (0, RiskLevel.LOW),
        (24.99, RiskLevel.LOW),
        (25, RiskLevel.MODERATE),
        (34.99, RiskLevel.MODERATE),
        (35, RiskLevel.HIGH),
        (44.99, RiskLevel.HIGH),
        (45, RiskLevel.SEVERE),
        (54.99, RiskLevel.SEVERE),
        (55, RiskLevel.NO_TRAVEL),
        (100, RiskLevel.NO_TRAVEL),
    ],
)
def test_wind_thresholds(wind, expected):
    level, _ = classify_wind(wind, 0)

    assert level == expected


@pytest.mark.parametrize(
    ("wind", "load", "expected"),
    [
        (35, 40000, RiskLevel.HIGH),
        (35, 40001, RiskLevel.SEVERE),
        (44.99, 40000, RiskLevel.HIGH),
        (44.99, 40001, RiskLevel.SEVERE),
        (45, 30000, RiskLevel.SEVERE),
        (45, 30001, RiskLevel.NO_TRAVEL),
        (54.99, 30000, RiskLevel.SEVERE),
        (54.99, 30001, RiskLevel.NO_TRAVEL),
        (55, 0, RiskLevel.NO_TRAVEL),
        (55, 60000, RiskLevel.NO_TRAVEL),
        (34.99, 60000, RiskLevel.MODERATE),
        (24.99, 60000, RiskLevel.LOW),
    ],
)
def test_load_dependent_wind_rules(
    wind,
    load,
    expected,
):
    level, _ = classify_wind(wind, load)

    assert level == expected


@pytest.mark.parametrize(
    ("rain", "expected"),
    [
        (0, RiskLevel.LOW),
        (0.0999, RiskLevel.LOW),
        (0.10, RiskLevel.MODERATE),
        (0.2499, RiskLevel.MODERATE),
        (0.25, RiskLevel.HIGH),
        (0.4999, RiskLevel.HIGH),
        (0.50, RiskLevel.SEVERE),
        (1.00, RiskLevel.SEVERE),
        (1.0000000001, RiskLevel.NO_TRAVEL),
        (1.0001, RiskLevel.NO_TRAVEL),
    ],
)
def test_rain_thresholds(rain, expected):
    level, _ = classify_rain(rain)

    assert level == expected


@pytest.mark.parametrize(
    ("snow", "expected"),
    [
        (0, RiskLevel.LOW),
        (0.4999, RiskLevel.LOW),
        (0.5, RiskLevel.MODERATE),
        (0.9999, RiskLevel.MODERATE),
        (1.0, RiskLevel.HIGH),
        (1.9999, RiskLevel.HIGH),
        (2.0, RiskLevel.SEVERE),
        (3.0, RiskLevel.SEVERE),
        (3.0000000001, RiskLevel.NO_TRAVEL),
        (3.0001, RiskLevel.NO_TRAVEL),
    ],
)
def test_snow_thresholds(snow, expected):
    level, _ = classify_snow(snow)

    assert level == expected


@pytest.mark.parametrize(
    "value",
    [
        None,
        -1,
        float("nan"),
        float("inf"),
        float("-inf"),
        True,
        "invalid",
    ],
)
def test_invalid_measurements(value):
    assert classify_wind(value, 35000)[0] == (RiskLevel.UNKNOWN)

    assert classify_rain(value)[0] == (RiskLevel.UNKNOWN)

    assert classify_snow(value)[0] == (RiskLevel.UNKNOWN)


@pytest.mark.parametrize(
    "load",
    [
        -1,
        None,
        float("nan"),
        float("inf"),
    ],
)
def test_invalid_load(load):
    with pytest.raises(ValueError):
        classify_wind(35, load)


def make_weather(wind=0, rain=0, snow=0):
    return {
        "wind_mph": wind,
        "rain_in_per_hour": rain,
        "snow_in_per_hour": snow,
    }


def test_combined_risk_uses_highest_hazard():
    risk = RiskService.calculate_checkpoint_risk(
        make_weather(
            wind=20,
            rain=0.6,
            snow=1,
        ),
        35000,
    )

    assert risk["level"] == "SEVERE"
    assert risk["score"] == 3
    assert risk["data_complete"] is True


def test_snowfall_no_travel():
    risk = RiskService.calculate_checkpoint_risk(
        make_weather(
            wind=20,
            rain=0,
            snow=3.1,
        ),
        0,
    )

    assert risk["level"] == "NO_TRAVEL"
    assert risk["score"] == 4


def test_missing_weather():
    risk = RiskService.calculate_checkpoint_risk(
        {},
        35000,
    )

    assert risk["level"] == "UNKNOWN"
    assert risk["score"] is None
    assert risk["data_complete"] is False
    assert len(risk["missing_fields"]) == 3


def test_partial_weather_is_unknown():
    risk = RiskService.calculate_checkpoint_risk(
        make_weather(
            wind=20,
            rain=None,
            snow=0,
        ),
        35000,
    )

    assert risk["level"] == "UNKNOWN"
    assert risk["known_max"] == "LOW"
    assert risk["score"] is None


def test_preserve_known_severe_hazard():
    risk = RiskService.calculate_checkpoint_risk(
        make_weather(
            wind=40,
            rain=None,
            snow=0,
        ),
        45000,
    )

    assert risk["level"] == "UNKNOWN"
    assert risk["known_max"] == "SEVERE"
    assert risk["data_complete"] is False


def test_no_travel_takes_priority_over_unknown():
    risk = RiskService.calculate_checkpoint_risk(
        make_weather(
            wind=55,
            rain=None,
            snow=None,
        ),
        35000,
    )

    assert risk["level"] == "NO_TRAVEL"
    assert risk["score"] == 4
    assert risk["data_complete"] is False


def test_zero_weather_is_valid_low_risk():
    risk = RiskService.calculate_checkpoint_risk(
        make_weather(),
        35000,
    )

    assert risk["level"] == "LOW"
    assert risk["score"] == 0
    assert risk["data_complete"] is True


def test_load_rule_explanation():
    risk = RiskService.calculate_checkpoint_risk(
        make_weather(
            wind=48,
            rain=0,
            snow=0,
        ),
        35000,
    )

    assert risk["level"] == "NO_TRAVEL"

    assert "30,000 lb" in risk["explanation"]

    assert risk["hazards"]["wind"]["level"] == ("NO_TRAVEL")


def test_floating_point_conversion_artifact():
    level, _ = classify_rain(0.24999999999999997)

    assert level == RiskLevel.HIGH
