"""Select exact UTC frames from the existing raw hourly weather cache."""

from datetime import UTC

from django.utils import timezone

from routing.constants import CORRIDOR_HORIZON_HOURS

from .corridor import coordinate_key
from .weather import WeatherService, iso_timestamp, valid_forecast, value_at
from .weather_units import precipitation_to_inches, safe_number, wind_to_mph

UNITS = {"wind_mph": "mph", "rain_in_per_hour": "in/hr", "snow_in_per_hour": "in/hr"}


def _measurements(hourly, units, index):
    def convert(field, converter=precipitation_to_inches):
        unit = units.get(field)
        if not isinstance(unit, str):
            return None
        try:
            return safe_number(converter(value_at(hourly, field, index), unit))
        except OverflowError:
            return None

    rain = convert("rain")
    showers = convert("showers")
    return {
        "wind_mph": convert("wind_speed_10m", wind_to_mph),
        "rain_in_per_hour": safe_number(rain + showers)
        if rain is not None and showers is not None
        else None,
        "snow_in_per_hour": convert("snowfall"),
    }


def _series(point, entry, frames):
    result = {
        "id": point["id"],
        "lat": point["lat"],
        "lng": point["lng"],
        "fetched_at": None,
        **{key: [None] * len(frames) for key in UNITS},
    }
    forecast = entry.get("forecast") if entry else None
    if not isinstance(forecast, dict) or not valid_forecast(forecast):
        return result
    result["fetched_at"] = entry.get("fetched_at")
    hourly = forecast["hourly"]
    units = forecast.get("hourly_units")
    if not isinstance(units, dict):
        return result
    # valid_forecast guarantees a contiguous hourly series in UTC.
    start = hourly["time"][0]
    for i, timestamp in enumerate(frames):
        index, remainder = divmod(timestamp - start, 3600)
        if remainder or not 0 <= index < len(hourly["time"]):
            continue
        for key, value in _measurements(hourly, units, index).items():
            result[key][i] = value
    return result


def corridor_forecast(points, requested_at):
    reference = requested_at.astimezone(UTC).replace(minute=0, second=0, microsecond=0)
    frames = [
        int(reference.timestamp()) + h * 3600 for h in range(CORRIDOR_HORIZON_HOURS + 1)
    ]
    locations = [coordinate_key(p["lng"], p["lat"]) for p in points]
    forecasts, warnings = WeatherService.get_forecasts(locations)
    samples = [
        _series(point, forecasts.get(key), frames)
        for point, key in zip(points, locations, strict=True)
    ]
    total = len(samples)
    coverage = {}
    valid = 0
    for key in UNITS:
        counts = [
            sum(sample[key][i] is not None for sample in samples)
            for i in range(len(frames))
        ]
        coverage[key] = {
            "valid_counts": counts,
            "percent": [round(n * 100 / total, 2) for n in counts],
        }
        valid += sum(counts)
    status = "COMPLETE"
    if valid < total * len(frames) * len(UNITS):
        status = "PARTIAL" if valid else "UNAVAILABLE"
        warnings = [
            *warnings,
            "Some forecast measurements are unavailable."
            if valid
            else "No corridor measurements are available.",
        ]
    return {
        "status": status,
        "source": "Open-Meteo",
        "reference_time": reference.isoformat(),
        "generated_at": timezone.now().astimezone(UTC).isoformat(),
        "horizon_hours": CORRIDOR_HORIZON_HOURS,
        "step_hours": 1,
        "timestamps": [iso_timestamp(t) for t in frames],
        "units": UNITS,
        "sample_count": total,
        "points": samples,
        "coverage": coverage,
        "warnings": warnings,
    }
