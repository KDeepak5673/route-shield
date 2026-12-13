import httpx
from django.conf import settings

from routing.constants import WEATHER_HOURLY_VARIABLES
from routing.exceptions import (
    ProviderError,
    ProviderRateLimit,
    ProviderUnavailable,
)


class WeatherClient:
    @staticmethod
    def fetch_batch(locations):

        if not locations:
            return []

        params = {
            "latitude": ",".join(str(lat) for lat, lng in locations),
            "longitude": ",".join(str(lng) for lat, lng in locations),
            "hourly": ",".join(WEATHER_HOURLY_VARIABLES),
            "timezone": "GMT",
            "timeformat": "unixtime",
            "forecast_days": (settings.WEATHER_FORECAST_DAYS),
            "wind_speed_unit": "kmh",
            "precipitation_unit": "mm",
            "temperature_unit": "celsius",
        }

        if settings.WEATHER_API_KEY:
            params["apikey"] = settings.WEATHER_API_KEY

        try:
            response = httpx.get(
                settings.WEATHER_API_URL,
                params=params,
                timeout=settings.WEATHER_REQUEST_TIMEOUT,
            )

        except httpx.TimeoutException as exc:
            raise ProviderUnavailable("Weather API request timed out.") from exc

        except httpx.RequestError as exc:
            raise ProviderUnavailable("Unable to connect to Open-Meteo.") from exc

        if response.status_code == 429:
            raise ProviderRateLimit("Weather API rate limit reached.")

        if response.status_code >= 500:
            raise ProviderUnavailable("Weather provider is unavailable.")

        if not response.is_success:
            raise ProviderError("Weather provider rejected the request.")

        try:
            data = response.json()

        except ValueError as exc:
            raise ProviderError("Invalid weather provider response.") from exc

        if isinstance(data, dict):
            data = [data]

        if (
            not isinstance(data, list)
            or len(data) != len(locations)
            or not all(isinstance(item, dict) for item in data)
        ):
            raise ProviderError("Unexpected multi-location response.")

        return data
