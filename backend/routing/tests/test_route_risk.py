import pytest

from routing.constants import METERS_PER_MILE
from routing.services.route_risk import (
    RouteRiskService,
)
from routing.tests.risk_fixtures import (
    make_risk_route,
    set_checkpoint_weather,
)


def test_distance_weighted_average():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 0, 35, 45],
    )

    RouteRiskService.assess_route(
        route,
        load_weight_lb=0,
    )

    summary = route["risk_summary"]

    assert summary["low_miles"] == pytest.approx(25)

    assert summary["high_miles"] == pytest.approx(25)

    assert summary["severe_miles"] == pytest.approx(10)

    assert summary["average_risk"] == pytest.approx(80 / 60)

    assert summary["max_risk"] == "SEVERE"

    assert summary["assessment_complete"] is True


def test_segment_count():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 0, 35, 45],
    )

    RouteRiskService.assess_route(route, 0)

    assert len(route["risk_segments"]) == (len(route["checkpoints"]) - 1)


def test_total_risk_mileage():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 25, 35, 45],
    )

    RouteRiskService.assess_route(route, 0)

    summary = route["risk_summary"]

    total = sum(summary["distance_meters_by_risk"].values())

    assert total == pytest.approx(60 * METERS_PER_MILE)


def test_distribution_totals_100_percent():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 25, 35, 45],
    )

    RouteRiskService.assess_route(route, 0)

    distribution = route["risk_summary"]["risk_distribution"]

    assert sum(distribution.values()) == (pytest.approx(100))


def test_no_travel_mileage():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 0, 0, 55],
    )

    RouteRiskService.assess_route(route, 0)

    summary = route["risk_summary"]

    assert summary["has_no_travel"] is True

    assert summary["no_travel_miles"] == (pytest.approx(10))

    assert summary["max_risk"] == "NO_TRAVEL"


def test_unknown_segments():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, None, 0, 0],
    )

    RouteRiskService.assess_route(route, 0)

    summary = route["risk_summary"]

    assert summary["unknown_miles"] == (pytest.approx(50))

    assert summary["low_miles"] == (pytest.approx(10))

    assert summary["average_risk"] is None
    assert summary["max_risk"] == "UNKNOWN"

    assert summary["assessment_complete"] is False


def test_no_travel_overrides_unknown_segment():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 0, None, 55],
    )

    RouteRiskService.assess_route(route, 0)

    summary = route["risk_summary"]

    assert summary["unknown_miles"] == (pytest.approx(25))

    assert summary["no_travel_miles"] == (pytest.approx(10))

    assert summary["average_risk"] is None

    assert summary["max_risk"] == "NO_TRAVEL"


def test_all_low_risk():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 0, 0, 0],
    )

    RouteRiskService.assess_route(route, 0)

    summary = route["risk_summary"]

    assert summary["low_miles"] == (pytest.approx(60))

    assert summary["average_risk"] == 0
    assert summary["max_risk"] == "LOW"


def test_geometry_preserves_original_vertices():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 25, 35, 45],
    )

    RouteRiskService.assess_route(route, 0)

    points = [
        point
        for segment in route["risk_segments"]
        for line in segment["geometry"]["coordinates"]
        for point in line
    ]

    # The bend must not be replaced by a straight line.
    assert [-99.5, 40.3] in points


def test_adjacent_segment_geometry_connects():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 25, 35, 45],
    )

    RouteRiskService.assess_route(route, 0)

    segments = route["risk_segments"]

    first_end = segments[0]["geometry"]["coordinates"][-1][-1]

    second_start = segments[1]["geometry"]["coordinates"][0][0]

    assert first_end == pytest.approx(second_start)


def test_load_changes_route_risk():
    route = set_checkpoint_weather(
        make_risk_route(),
        [0, 0, 45, 45],
    )

    RouteRiskService.assess_route(route, 30000)

    assert route["risk_summary"]["max_risk"] == ("SEVERE")

    RouteRiskService.assess_route(route, 30001)

    assert route["risk_summary"]["max_risk"] == ("NO_TRAVEL")
