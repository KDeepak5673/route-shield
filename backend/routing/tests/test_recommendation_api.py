import pytest

from routing.services.recommendation import (
    RecommendationService,
    evaluate_eligibility,
    ranking_key,
)


def make_route(
    route_id="route-1",
    severe=0,
    high=0,
    average=0,
    duration=3600,
    *,
    no_travel=False,
    unknown=False,
    complete=True,
    critical=False,
):
    if no_travel:
        max_risk = "NO_TRAVEL"

    elif unknown:
        max_risk = "UNKNOWN"

    elif severe > 0:
        max_risk = "SEVERE"

    elif high > 0:
        max_risk = "HIGH"

    elif average is not None and average > 0:
        max_risk = "MODERATE"

    else:
        max_risk = "LOW"

    return {
        "id": route_id,
        "name": route_id,
        "duration_seconds": duration,
        "critical_violation": critical,
        "risk_summary": {
            "max_risk": max_risk,
            "severe_miles": severe,
            "high_miles": high,
            "average_risk": average,
            "has_no_travel": no_travel,
            "has_unknown": unknown,
            "no_travel_miles": (25 if no_travel else 0),
            "unknown_miles": (25 if unknown else 0),
            "assessment_complete": complete,
        },
    }


def test_severe_miles_have_highest_priority():
    routes = [
        make_route(
            "fast-route",
            severe=10,
            high=0,
            average=0.1,
            duration=3600,
        ),
        make_route(
            "preferred-route",
            severe=0,
            high=100,
            average=1.5,
            duration=7200,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == ("preferred-route")

    assert result["deciding_criterion"] == ("severe_miles")


def test_high_miles_are_second_priority():
    routes = [
        make_route(
            "route-1",
            severe=0,
            high=50,
            average=0.2,
            duration=3600,
        ),
        make_route(
            "route-2",
            severe=0,
            high=10,
            average=0.8,
            duration=7200,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == "route-2"

    assert result["deciding_criterion"] == ("high_miles")


def test_average_risk_is_third_priority():
    routes = [
        make_route(
            "route-1",
            severe=0,
            high=0,
            average=0.8,
            duration=3600,
        ),
        make_route(
            "route-2",
            severe=0,
            high=0,
            average=0.2,
            duration=7200,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == "route-2"

    assert result["deciding_criterion"] == ("average_risk")


def test_duration_is_final_priority():
    routes = [
        make_route(
            "route-1",
            duration=7200,
        ),
        make_route(
            "route-2",
            duration=3600,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == "route-2"

    assert result["deciding_criterion"] == ("duration_seconds")


@pytest.mark.parametrize(
    ("options", "expected_code"),
    [
        (
            {"no_travel": True},
            "NO_TRAVEL",
        ),
        (
            {"unknown": True},
            "UNKNOWN_RISK",
        ),
        (
            {"complete": False},
            "INCOMPLETE_ASSESSMENT",
        ),
        (
            {"critical": True},
            "ROUTING_RESTRICTION",
        ),
        (
            {"average": None},
            "INVALID_METRICS",
        ),
        (
            {"duration": 0},
            "INVALID_METRICS",
        ),
        (
            {"severe": -1},
            "INVALID_METRICS",
        ),
        (
            {"average": 5},
            "INVALID_METRICS",
        ),
    ],
)
def test_route_exclusion(options, expected_code):
    route = make_route(**options)

    eligibility = evaluate_eligibility(route)

    assert eligibility["eligible"] is False

    codes = {reason["code"] for reason in eligibility["reasons"]}

    assert expected_code in codes


def test_excluded_route_cannot_win():
    routes = [
        make_route(
            "restricted",
            duration=1800,
            no_travel=True,
        ),
        make_route(
            "eligible",
            severe=10,
            high=50,
            average=1,
            duration=7200,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == "eligible"

    assert result["fastest_route_id"] == "restricted"

    assert result["fastest_eligible_route_id"] == ("eligible")

    assert routes[0]["recommendation"]["rank"] is None

    assert routes[0]["recommendation"]["is_recommended"] is False


def test_unknown_route_is_never_recommended():
    routes = [
        make_route(
            "unknown",
            unknown=True,
            complete=False,
            average=None,
        ),
        make_route(
            "known",
            severe=25,
            average=1,
            duration=7200,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == "known"


def test_severe_route_remains_eligible():
    route = make_route(
        severe=25,
        average=1,
    )

    assert evaluate_eligibility(route)["eligible"] is True


def test_missing_risk_summary():
    route = make_route()

    del route["risk_summary"]

    assert evaluate_eligibility(route)["eligible"] is False


def test_missing_restriction_status():
    route = make_route()

    del route["critical_violation"]

    assert evaluate_eligibility(route)["eligible"] is False


@pytest.mark.parametrize(
    "value",
    [
        float("nan"),
        float("inf"),
        float("-inf"),
        True,
        "invalid",
    ],
)
def test_invalid_average_risk(value):
    route = make_route()

    route["risk_summary"]["average_risk"] = value

    assert evaluate_eligibility(route)["eligible"] is False


def test_no_routes():
    result = RecommendationService.recommend([])

    assert result["status"] == "NO_ROUTES"

    assert result["recommended_route_id"] is None

    assert result["fastest_route_id"] is None

    assert result["ranked_route_ids"] == []


def test_all_routes_excluded():
    routes = [
        make_route(
            "route-1",
            no_travel=True,
        ),
        make_route(
            "route-2",
            unknown=True,
            complete=False,
            average=None,
        ),
        make_route(
            "route-3",
            critical=True,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["status"] == "NO_ELIGIBLE_ROUTE"

    assert result["recommended_route_id"] is None

    assert result["eligible_route_count"] == 0

    assert result["excluded_route_count"] == 3

    assert result["ranked_route_ids"] == []

    assert all(not route["recommendation"]["is_recommended"] for route in routes)


def test_single_eligible_route():
    routes = [
        make_route("route-1"),
    ]

    result = RecommendationService.recommend(routes)

    assert result["status"] == "RECOMMENDED"

    assert result["recommended_route_id"] == "route-1"

    assert result["deciding_criterion"] == ("only_eligible_route")


def test_deterministic_tie_breaker():
    routes = [
        make_route("route-b"),
        make_route("route-a"),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == "route-a"

    assert result["deciding_criterion"] == ("tie_breaker")


def test_original_route_order_preserved():
    routes = [
        make_route("route-1", duration=7200),
        make_route("route-2", duration=3600),
        make_route("route-3", duration=5400),
    ]

    original_order = [route["id"] for route in routes]

    result = RecommendationService.recommend(routes)

    assert [route["id"] for route in routes] == original_order

    assert result["ranked_route_ids"] == [
        "route-2",
        "route-3",
        "route-1",
    ]


def test_ranking_uses_unrounded_values():
    routes = [
        make_route(
            "route-1",
            severe=10.004,
            duration=3600,
        ),
        make_route(
            "route-2",
            severe=10.001,
            duration=7200,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == "route-2"


def test_recommendation_flags_are_recalculated():
    routes = [
        make_route("route-1"),
        make_route("route-2", duration=7200),
    ]

    RecommendationService.recommend(routes)

    routes[0]["risk_summary"]["has_no_travel"] = True

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == "route-2"

    assert routes[0]["recommendation"]["is_recommended"] is False

    assert routes[1]["recommendation"]["is_recommended"] is True


def test_ranking_key_order():
    route = make_route(
        "route-1",
        severe=10,
        high=20,
        average=0.5,
        duration=3600,
    )

    assert ranking_key(route) == (
        10,
        20,
        0.5,
        3600,
        "route-1",
    )


def test_trade_off_calculation():
    routes = [
        make_route(
            "fastest",
            severe=50,
            high=100,
            average=0.5,
            duration=52080,
        ),
        make_route(
            "recommended",
            severe=0,
            high=21,
            average=0.17,
            duration=60000,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == ("recommended")

    assert result["extra_duration_seconds"] == 7920

    assert result["severe_miles_saved"] == (pytest.approx(50))

    assert result["high_miles_saved"] == (pytest.approx(79))

    assert result["average_risk_reduction"] == (pytest.approx(0.33))


def test_signed_trade_off_metrics():
    routes = [
        make_route(
            "fastest",
            severe=10,
            high=0,
            average=0.1,
            duration=3600,
        ),
        make_route(
            "recommended",
            severe=0,
            high=30,
            average=0.4,
            duration=7200,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["recommended_route_id"] == ("recommended")

    assert result["severe_miles_saved"] == 10

    assert result["high_miles_saved"] == -30

    assert result["average_risk_reduction"] == (pytest.approx(-0.3))


def test_fastest_overall_is_excluded():
    routes = [
        make_route(
            "restricted-fastest",
            duration=1800,
            no_travel=True,
        ),
        make_route(
            "eligible-route",
            duration=3600,
        ),
    ]

    result = RecommendationService.recommend(routes)

    assert result["fastest_route_id"] == ("restricted-fastest")

    assert result["fastest_eligible_route_id"] == ("eligible-route")

    assert result["extra_duration_seconds"] == 0

    assert result["extra_duration_vs_fastest_overall_seconds"] == 1800


from datetime import timedelta
from unittest.mock import patch

from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from routing.tests.risk_fixtures import (
    make_risk_route,
    set_checkpoint_weather,
)


class RecommendationApiTests(APITestCase):
    def setUp(self):
        self.departure = timezone.now() + timedelta(hours=1)

        self.payload = {
            "origin": {
                "name": "Origin",
                "lat": 40,
                "lng": -100,
            },
            "destination": {
                "name": "Destination",
                "lat": 40,
                "lng": -99,
            },
            "departure_time": (self.departure.isoformat()),
            "load_weight_lb": 35000,
            "checkpoint_interval_miles": 25,
        }

    def build_route(
        self,
        route_id,
        name,
        duration,
    ):
        route = make_risk_route(departure=self.departure)

        route["id"] = route_id
        route["name"] = name

        route["duration_seconds"] = duration

        arrival = (self.departure + timedelta(seconds=duration)).isoformat()

        route["arrival_time"] = arrival

        route["sections"][0]["arrival_time"] = arrival

        route["sections"][0]["duration_seconds"] = duration

        return route

    @patch("routing.views.WeatherService.enrich_routes")
    @patch("routing.views.DirectionsService.get_routes")
    def test_recommendation_in_full_pipeline(
        self,
        mock_routes,
        mock_weather,
    ):
        mock_routes.return_value = {
            "routes": [
                self.build_route(
                    "route-1",
                    "Route 1",
                    3600,
                ),
                self.build_route(
                    "route-2",
                    "Route 2",
                    7200,
                ),
            ],
            "warnings": [],
        }

        def enrich(routes):
            set_checkpoint_weather(
                routes[0],
                [0, 0, 45, 45],
            )

            set_checkpoint_weather(
                routes[1],
                [0, 0, 0, 0],
            )

            for route in routes:
                route["weather_complete"] = True

            return []

        mock_weather.side_effect = enrich

        response = self.client.post(
            reverse("routing:analyze_trip"),
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        recommendation = response.data["recommendation"]

        self.assertEqual(
            recommendation["recommended_route_id"],
            "route-2",
        )

        self.assertEqual(
            recommendation["fastest_route_id"],
            "route-1",
        )

        self.assertEqual(
            recommendation["eligible_route_count"],
            1,
        )

        self.assertEqual(
            recommendation["excluded_route_count"],
            1,
        )

        routes = response.data["routes"]

        self.assertFalse(routes[0]["recommendation"]["eligible"])

        self.assertTrue(routes[1]["recommendation"]["is_recommended"])

    @patch("routing.views.WeatherService.enrich_routes")
    @patch("routing.views.DirectionsService.get_routes")
    def test_no_eligible_route(
        self,
        mock_routes,
        mock_weather,
    ):
        mock_routes.return_value = {
            "routes": [
                self.build_route(
                    "route-1",
                    "Route 1",
                    3600,
                ),
            ],
            "warnings": [],
        }

        def enrich(routes):
            set_checkpoint_weather(
                routes[0],
                [None, None, None, None],
            )

            routes[0]["weather_complete"] = False

            return []

        mock_weather.side_effect = enrich

        response = self.client.post(
            reverse("routing:analyze_trip"),
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        recommendation = response.data["recommendation"]

        self.assertEqual(
            recommendation["status"],
            "NO_ELIGIBLE_ROUTE",
        )

        self.assertIsNone(recommendation["recommended_route_id"])

        self.assertEqual(
            response.data["route_count"],
            1,
        )

        self.assertTrue(response.data["warnings"])
