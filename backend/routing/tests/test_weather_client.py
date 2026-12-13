from unittest.mock import patch

import httpx
from django.test import SimpleTestCase

from routing.exceptions import (
    ProviderError,
    ProviderRateLimit,
    ProviderUnavailable,
)
from routing.services.weather_client import (
    WeatherClient,
)
from routing.tests.test_weather import (
    make_forecast,
)


class WeatherClientTests(SimpleTestCase):
    @patch("routing.services.weather_client.httpx.get")
    def test_single_location(self, mock_get):

        mock_get.return_value = httpx.Response(
            200,
            json=make_forecast(),
        )

        result = WeatherClient.fetch_batch([(40, -100)])

        self.assertEqual(len(result), 1)

    @patch("routing.services.weather_client.httpx.get")
    def test_multiple_locations(self, mock_get):

        mock_get.return_value = httpx.Response(
            200,
            json=[
                make_forecast(),
                make_forecast(),
            ],
        )

        result = WeatherClient.fetch_batch(
            [
                (40, -100),
                (41, -101),
            ]
        )

        self.assertEqual(len(result), 2)

        params = mock_get.call_args.kwargs["params"]

        self.assertEqual(
            params["latitude"],
            "40,41",
        )

        self.assertEqual(
            params["longitude"],
            "-100,-101",
        )

        self.assertEqual(
            params["timezone"],
            "GMT",
        )

    @patch("routing.services.weather_client.httpx.get")
    def test_timeout(self, mock_get):

        mock_get.side_effect = httpx.ReadTimeout("Timeout")

        with self.assertRaises(ProviderUnavailable):
            WeatherClient.fetch_batch([(40, -100)])

    @patch("routing.services.weather_client.httpx.get")
    def test_rate_limit(self, mock_get):

        mock_get.return_value = httpx.Response(
            429,
        )

        with self.assertRaises(ProviderRateLimit):
            WeatherClient.fetch_batch([(40, -100)])

    @patch("routing.services.weather_client.httpx.get")
    def test_invalid_response_length(
        self,
        mock_get,
    ):

        mock_get.return_value = httpx.Response(
            200,
            json=[make_forecast()],
        )

        with self.assertRaises(ProviderError):
            WeatherClient.fetch_batch(
                [
                    (40, -100),
                    (41, -101),
                ]
            )
