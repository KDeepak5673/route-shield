import math


def safe_number(value):

    if isinstance(value, bool):
        return None

    if not isinstance(value, (int, float)):
        return None

    if not math.isfinite(value):
        return None

    return float(value)


def wind_to_mph(value, unit):

    value = safe_number(value)

    if value is None or value < 0:
        return None

    conversions = {
        "mph": 1.0,
        "km/h": 1 / 1.609344,
        "kmh": 1 / 1.609344,
        "m/s": 3600 / 1609.344,
        "kn": 1.150779448,
    }

    factor = conversions.get(unit)

    return value * factor if factor is not None else None


def precipitation_to_inches(value, unit):

    value = safe_number(value)

    if value is None or value < 0:
        return None

    conversions = {
        "inch": 1.0,
        "in": 1.0,
        "mm": 1 / 25.4,
        "cm": 1 / 2.54,
    }

    factor = conversions.get(unit)

    return value * factor if factor is not None else None


def temperature_to_fahrenheit(value, unit):

    value = safe_number(value)

    if value is None:
        return None

    if unit == "°F":
        return value

    if unit == "°C":
        return value * 9 / 5 + 32

    return None
