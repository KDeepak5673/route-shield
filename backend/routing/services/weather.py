import hashlib
import logging
from bisect import bisect_left
from concurrent.futures import (
    ThreadPoolExecutor,
    as_completed,
)
from datetime import UTC, datetime
from itertools import pairwise

from django.conf import settings
from django.core.cache import cache

from routing.constants import (
    WEATHER_HOURLY_VARIABLES,
    WEATHER_REQUIRED_FIELDS,
)
from routing.exceptions import (
    ProviderError,
    ProviderRateLimit,
    ProviderUnavailable,
)
from routing.limits import provider_budget

from .eta import parse_timestamp
from .weather_client import WeatherClient
from .weather_units import (
    precipitation_to_inches,
    safe_number,
    temperature_to_fahrenheit,
    wind_to_mph,
)

logger = logging.getLogger(__name__)


def iso_timestamp(timestamp):

    return datetime.fromtimestamp(
        timestamp,
        tz=UTC,
    ).isoformat()


def valid_forecast(forecast):

    hourly = forecast.get("hourly")

    if not isinstance(hourly, dict):
        return False

    times = hourly.get("time")

    if not isinstance(times, list) or not times:
        return False

    if not all(
        isinstance(value, int) and not isinstance(value, bool) for value in times
    ):
        return False

    if forecast.get("utc_offset_seconds") != 0:
        return False

    return all(second - first == 3600 for first, second in pairwise(times))


def value_at(hourly, field, index):

    values = hourly.get(field)

    if not isinstance(values, list):
        return None

    if index < 0 or index >= len(values):
        return None

    return safe_number(values[index])


def interpolate_value(
    hourly,
    field,
    lower_index,
    upper_index,
    fraction,
):

    lower = value_at(
        hourly,
        field,
        lower_index,
    )

    upper = value_at(
        hourly,
        field,
        upper_index,
    )

    if lower is None or upper is None:
        return None

    if field == "wind_speed_10m" and (lower < 0 or upper < 0):
        return None

    return lower + fraction * (upper - lower)


def unavailable_weather(reason):

    return {
        "status": "UNAVAILABLE",
        "reason": reason,
        "source": "Open-Meteo",
        "wind_mph": None,
        "wind_gusts_mph": None,
        "rain_in_per_hour": None,
        "snow_in_per_hour": None,
        "temperature_f": None,
        "weather_code": None,
        "forecast_time": None,
        "forecast_hour_start": None,
        "forecast_hour_end": None,
        "fetched_at": None,
        "missing_fields": list(WEATHER_REQUIRED_FIELDS),
    }


def sample_forecast(
    forecast,
    eta,
    fetched_at=None,
):

    units = forecast.get("hourly_units")

    if not isinstance(units, dict):
        units = {}

    if not valid_forecast(forecast):
        return unavailable_weather("INVALID_FORECAST")

    hourly = forecast["hourly"]
    times = hourly["time"]

    units = forecast.get("hourly_units") or {}

    timestamp = parse_timestamp(eta).timestamp()

    if timestamp < times[0] or timestamp > times[-1]:
        return unavailable_weather("OUTSIDE_FORECAST_HORIZON")

    upper_index = bisect_left(
        times,
        timestamp,
    )

    if times[upper_index] == timestamp:
        lower_index = upper_index
        fraction = 0.0

    else:
        lower_index = upper_index - 1

        fraction = (timestamp - times[lower_index]) / (
            times[upper_index] - times[lower_index]
        )

    wind = interpolate_value(
        hourly,
        "wind_speed_10m",
        lower_index,
        upper_index,
        fraction,
    )

    temperature = interpolate_value(
        hourly,
        "temperature_2m",
        lower_index,
        upper_index,
        fraction,
    )

    gusts = value_at(
        hourly,
        "wind_gusts_10m",
        upper_index,
    )

    rain = value_at(
        hourly,
        "rain",
        upper_index,
    )

    showers = value_at(
        hourly,
        "showers",
        upper_index,
    )

    snow = value_at(
        hourly,
        "snowfall",
        upper_index,
    )

    rain_inches = precipitation_to_inches(
        rain,
        units.get("rain"),
    )

    showers_inches = precipitation_to_inches(
        showers,
        units.get("showers"),
    )

    total_rain = (
        rain_inches + showers_inches
        if rain_inches is not None and showers_inches is not None
        else None
    )

    weather_code = value_at(
        hourly,
        "weather_code",
        upper_index,
    )

    forecast_end = times[upper_index]

    weather = {
        "status": "AVAILABLE",
        "reason": None,
        "source": "Open-Meteo",
        "wind_mph": wind_to_mph(
            wind,
            units.get("wind_speed_10m"),
        ),
        "wind_gusts_mph": wind_to_mph(
            gusts,
            units.get("wind_gusts_10m"),
        ),
        "rain_in_per_hour": total_rain,
        "snow_in_per_hour": (
            precipitation_to_inches(
                snow,
                units.get("snowfall"),
            )
        ),
        "temperature_f": (
            temperature_to_fahrenheit(
                temperature,
                units.get("temperature_2m"),
            )
        ),
        "weather_code": (
            int(weather_code)
            if weather_code is not None and weather_code.is_integer()
            else None
        ),
        "forecast_time": iso_timestamp(forecast_end),
        "forecast_hour_start": iso_timestamp(forecast_end - 3600),
        "forecast_hour_end": iso_timestamp(forecast_end),
        "fetched_at": fetched_at,
    }

    missing = [field for field in WEATHER_REQUIRED_FIELDS if weather[field] is None]

    weather["missing_fields"] = missing

    if len(missing) == len(WEATHER_REQUIRED_FIELDS):
        weather["status"] = "UNAVAILABLE"
        weather["reason"] = "MISSING_WEATHER_VALUES"

    elif missing:
        weather["status"] = "PARTIAL"
        weather["reason"] = "MISSING_WEATHER_VALUES"

    return weather


def location_key(lat, lng):

    return (
        round(float(lat), 5),
        round(float(lng), 5),
    )


def forecast_cache_key(location):

    lat, lng = location

    today = datetime.now(UTC).date().isoformat()

    payload = (
        f"weather:v1:"
        f"{lat}:{lng}:"
        f"{today}:"
        f"{settings.WEATHER_FORECAST_DAYS}:"
        f"{settings.WEATHER_API_URL}:"
        f"{','.join(WEATHER_HOURLY_VARIABLES)}"
    )

    digest = hashlib.sha256(payload.encode()).hexdigest()

    return f"forecast:{digest}"


def create_batches(locations, batch_size):

    if batch_size <= 0:
        raise ValueError("Weather batch size must be positive.")

    return [
        locations[index : index + batch_size]
        for index in range(
            0,
            len(locations),
            batch_size,
        )
    ]


class WeatherService:
    @classmethod
    def get_forecasts(cls, locations):

        locations = list(dict.fromkeys(locations))

        if not locations:
            return {}, []

        keys = {location: forecast_cache_key(location) for location in locations}

        cached = cache.get_many(list(keys.values()))

        forecasts = {
            location: cached[key] for location, key in keys.items() if key in cached
        }

        missing_locations = [
            location for location in locations if location not in forecasts
        ]

        if not missing_locations:
            return forecasts, []

        provider_budget("weather", len(missing_locations))
        batches = create_batches(
            missing_locations,
            settings.WEATHER_BATCH_SIZE,
        )

        warnings = []
        failed_batches = 0
        invalid_forecasts = 0

        new_cache_entries = {}

        max_workers = min(
            max(1, settings.WEATHER_MAX_WORKERS),
            len(batches),
        )

        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            futures = {
                executor.submit(
                    WeatherClient.fetch_batch,
                    batch,
                ): batch
                for batch in batches
            }

            for future in as_completed(futures):
                batch = futures[future]

                try:
                    responses = future.result()

                except (
                    ProviderError,
                    ProviderRateLimit,
                    ProviderUnavailable,
                ) as exc:
                    # WeatherClient supplies a sanitized message. Never log request URLs.
                    logger.warning(
                        "Weather batch failed (%s): %s", type(exc).__name__, exc.detail
                    )
                    failed_batches += 1
                    continue

                fetched_at = datetime.now(UTC).isoformat()

                for location, response in zip(
                    batch,
                    responses,
                    strict=True,
                ):
                    if not valid_forecast(response):
                        invalid_forecasts += 1
                        continue

                    entry = {
                        "forecast": response,
                        "fetched_at": fetched_at,
                    }

                    forecasts[location] = entry

                    new_cache_entries[keys[location]] = entry

        if new_cache_entries:
            cache.set_many(
                new_cache_entries,
                timeout=settings.WEATHER_CACHE_TIMEOUT,
            )

        if failed_batches:
            warnings.append(
                f"{failed_batches} weather batch(es) could not be retrieved."
            )

        if invalid_forecasts:
            warnings.append(
                f"{invalid_forecasts} location(s) returned invalid forecasts."
            )

        return forecasts, warnings

    @classmethod
    def enrich_routes(cls, routes):

        locations = [
            location_key(
                checkpoint["lat"],
                checkpoint["lng"],
            )
            for route in routes
            for checkpoint in route["checkpoints"]
        ]

        forecasts, warnings = cls.get_forecasts(locations)

        for route in routes:
            available_count = 0
            partial_count = 0
            unavailable_count = 0

            checkpoints = route["checkpoints"]

            for checkpoint in checkpoints:
                key = location_key(
                    checkpoint["lat"],
                    checkpoint["lng"],
                )

                entry = forecasts.get(key)

                if entry is None:
                    weather = unavailable_weather("FORECAST_RETRIEVAL_FAILED")

                else:
                    weather = sample_forecast(
                        entry["forecast"],
                        checkpoint["eta"],
                        entry["fetched_at"],
                    )

                checkpoint["weather"] = weather

                match weather["status"]:
                    case "AVAILABLE":
                        available_count += 1

                    case "PARTIAL":
                        partial_count += 1

                    case _:
                        unavailable_count += 1

            total = len(checkpoints)

            coverage = available_count / total * 100 if total else 0

            route["weather_complete"] = total > 0 and available_count == total

            route["weather_coverage"] = {
                "total_checkpoints": total,
                "available_checkpoints": (available_count),
                "partial_checkpoints": (partial_count),
                "unavailable_checkpoints": (unavailable_count),
                "coverage_percent": round(
                    coverage,
                    2,
                ),
            }

            if not route["weather_complete"]:
                warnings.append(f"{route['name']} has incomplete weather coverage.")

        return warnings
