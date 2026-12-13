from datetime import UTC, datetime
from unittest.mock import patch

from django.core.cache import cache
from django.test import (
    SimpleTestCase,
    override_settings,
)

from routing.exceptions import ProviderUnavailable
from routing.services.weather import (
    WeatherService,
    sample_forecast,
)
from routing.services.weather_units import (
    precipitation_to_inches,
    temperature_to_fahrenheit,
    wind_to_mph,
)


def make_forecast():

    start = int(
        datetime(
            2027,
            1,
            1,
            10,
            tzinfo=UTC,
        ).timestamp()
    )

    return {
        "utc_offset_seconds": 0,
        "hourly_units": {
            "temperature_2m": "°C",
            "wind_speed_10m": "km/h",
            "wind_gusts_10m": "km/h",
            "rain": "mm",
            "showers": "mm",
            "snowfall": "cm",
        },
        "hourly": {
            "time": [
                start,
                start + 3600,
                start + 7200,
            ],
            "temperature_2m": [0, 10, 20],
            "wind_speed_10m": [
                32.18688,
                64.37376,
                80.4672,
            ],
            "wind_gusts_10m": [
                40,
                70,
                90,
            ],
            "rain": [
                2.54,
                7.62,
                12.7,
            ],
            "showers": [
                0,
                2.54,
                0,
            ],
            "snowfall": [
                0,
                2.54,
                5.08,
            ],
            "weather_code": [
                61,
                71,
                73,
            ],
        },
    }


class WeatherUnitTests(SimpleTestCase):
    def test_wind_conversion(self):

        self.assertAlmostEqual(
            wind_to_mph(64.37376, "km/h"),
            40,
        )

    def test_rain_conversion(self):

        self.assertAlmostEqual(
            precipitation_to_inches(25.4, "mm"),
            1,
        )

    def test_snow_conversion(self):

        self.assertAlmostEqual(
            precipitation_to_inches(2.54, "cm"),
            1,
        )

    def test_temperature_conversion(self):

        self.assertEqual(
            temperature_to_fahrenheit(0, "°C"),
            32,
        )

    def test_invalid_weather_values(self):

        self.assertIsNone(wind_to_mph(None, "km/h"))

        self.assertIsNone(precipitation_to_inches(-1, "mm"))

        self.assertIsNone(wind_to_mph(float("nan"), "mph"))

        self.assertIsNone(precipitation_to_inches(2, "unknown"))


class ForecastSamplingTests(SimpleTestCase):
    def test_interpolated_wind(self):

        weather = sample_forecast(
            make_forecast(),
            "2027-01-01T10:30:00Z",
        )

        self.assertAlmostEqual(
            weather["wind_mph"],
            30,
        )

        self.assertEqual(
            weather["status"],
            "AVAILABLE",
        )

    def test_rain_uses_preceding_hour(self):

        weather = sample_forecast(
            make_forecast(),
            "2027-01-01T10:30:00Z",
        )

        self.assertAlmostEqual(
            weather["rain_in_per_hour"],
            0.4,
        )

    def test_snow_uses_correct_hour(self):

        weather = sample_forecast(
            make_forecast(),
            "2027-01-01T10:30:00Z",
        )

        self.assertAlmostEqual(
            weather["snow_in_per_hour"],
            1,
        )

    def test_exact_hour_boundary(self):

        weather = sample_forecast(
            make_forecast(),
            "2027-01-01T10:00:00Z",
        )

        self.assertAlmostEqual(
            weather["wind_mph"],
            20,
        )

        self.assertAlmostEqual(
            weather["rain_in_per_hour"],
            0.1,
        )

    def test_timezone_conversion(self):

        weather = sample_forecast(
            make_forecast(),
            "2027-01-01T04:30:00-06:00",
        )

        self.assertAlmostEqual(
            weather["wind_mph"],
            30,
        )

    def test_outside_forecast_horizon(self):

        weather = sample_forecast(
            make_forecast(),
            "2027-01-02T10:00:00Z",
        )

        self.assertEqual(
            weather["status"],
            "UNAVAILABLE",
        )

        self.assertIsNone(weather["wind_mph"])

    def test_missing_rainfall(self):

        forecast = make_forecast()

        forecast["hourly"]["rain"][1] = None

        weather = sample_forecast(
            forecast,
            "2027-01-01T10:30:00Z",
        )

        self.assertEqual(
            weather["status"],
            "PARTIAL",
        )

        self.assertIsNone(weather["rain_in_per_hour"])

    def test_missing_hour(self):

        forecast = make_forecast()

        forecast["hourly"]["time"][1] += 60

        weather = sample_forecast(
            forecast,
            "2027-01-01T10:30:00Z",
        )

        self.assertEqual(
            weather["status"],
            "UNAVAILABLE",
        )


@override_settings(
    WEATHER_BATCH_SIZE=2,
    WEATHER_MAX_WORKERS=2,
    WEATHER_CACHE_TIMEOUT=900,
)
class WeatherCachingTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    @patch("routing.services.weather.WeatherClient.fetch_batch")
    def test_forecasts_are_cached(self, mock_fetch):

        mock_fetch.return_value = [make_forecast()]

        locations = [(41.8781, -87.6298)]

        first, _ = WeatherService.get_forecasts(locations)

        second, _ = WeatherService.get_forecasts(locations)

        self.assertEqual(first, second)

        mock_fetch.assert_called_once()

    @patch("routing.services.weather.WeatherClient.fetch_batch")
    def test_duplicate_locations(self, mock_fetch):

        mock_fetch.return_value = [make_forecast()]

        location = (41.8781, -87.6298)

        forecasts, _ = WeatherService.get_forecasts([location, location, location])

        self.assertEqual(len(forecasts), 1)

        mock_fetch.assert_called_once_with([location])

    @patch("routing.services.weather.WeatherClient.fetch_batch")
    def test_batching(self, mock_fetch):

        mock_fetch.side_effect = lambda batch: [make_forecast() for _ in batch]

        locations = [
            (40, -100),
            (41, -101),
            (42, -102),
            (43, -103),
            (44, -104),
        ]

        forecasts, warnings = WeatherService.get_forecasts(locations)

        self.assertEqual(len(forecasts), 5)
        self.assertEqual(warnings, [])

        self.assertEqual(
            mock_fetch.call_count,
            3,
        )

    @patch("routing.services.weather.WeatherClient.fetch_batch")
    def test_partial_batch_failure(
        self,
        mock_fetch,
    ):

        def fetch(batch):

            if (40, -100) in batch:
                raise ProviderUnavailable()

            return [make_forecast() for _ in batch]

        mock_fetch.side_effect = fetch

        forecasts, warnings = WeatherService.get_forecasts(
            [
                (40, -100),
                (41, -101),
                (42, -102),
            ]
        )

        self.assertEqual(len(forecasts), 1)

        self.assertTrue(warnings)
