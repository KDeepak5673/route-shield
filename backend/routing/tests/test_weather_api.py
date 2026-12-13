from datetime import timedelta
from unittest.mock import patch

from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from routing.exceptions import ProviderUnavailable
from routing.tests.test_checkpoints import (
    make_route,
)
from routing.tests.test_weather import (
    make_forecast,
)


class WeatherApiTests(APITestCase):
    def setUp(self):

        cache.clear()

        self.departure = (timezone.now() + timedelta(hours=1)).replace(
            minute=0,
            second=0,
            microsecond=0,
        )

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

    def build_route(self):

        route = make_route(100)

        route["name"] = "Route 1"

        route["sections"][0]["departure_time"] = self.departure.isoformat()

        route["sections"][0]["arrival_time"] = (
            self.departure + timedelta(hours=2)
        ).isoformat()

        return route

    def build_forecast(self):

        forecast = make_forecast()

        start = int(self.departure.timestamp())

        forecast["hourly"]["time"] = [
            start,
            start + 3600,
            start + 7200,
        ]

        return forecast

    @patch("routing.services.weather.WeatherClient.fetch_batch")
    @patch("routing.views.DirectionsService.get_routes")
    def test_analyze_trip(
        self,
        mock_routes,
        mock_weather,
    ):

        mock_routes.return_value = {
            "routes": [self.build_route()],
            "warnings": [],
        }

        mock_weather.side_effect = lambda batch: [self.build_forecast() for _ in batch]

        response = self.client.post(
            reverse("routing:analyze_trip"),
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertTrue(response.data["weather_complete"])

        route = response.data["routes"][0]

        self.assertEqual(
            route["checkpoint_count"],
            5,
        )

        self.assertEqual(
            route["weather_coverage"]["coverage_percent"],
            100,
        )

        self.assertEqual(
            route["checkpoints"][0]["weather"]["status"],
            "AVAILABLE",
        )

    @patch("routing.services.weather.WeatherClient.fetch_batch")
    @patch("routing.views.DirectionsService.get_routes")
    def test_weather_provider_failure(
        self,
        mock_routes,
        mock_weather,
    ):

        mock_routes.return_value = {
            "routes": [self.build_route()],
            "warnings": [],
        }

        mock_weather.side_effect = ProviderUnavailable()

        response = self.client.post(
            reverse("routing:analyze_trip"),
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertFalse(response.data["weather_complete"])

        route = response.data["routes"][0]

        self.assertEqual(
            route["weather_coverage"]["coverage_percent"],
            0,
        )

        self.assertEqual(
            route["checkpoints"][0]["weather"]["status"],
            "UNAVAILABLE",
        )

        self.assertTrue(response.data["warnings"])
