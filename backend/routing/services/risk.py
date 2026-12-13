import math

from routing.constants import RISK_SCORES, RiskLevel

from .weather_units import safe_number


def normalize_measurement(value, thresholds):
    value = safe_number(value)

    if value is None or value < 0:
        return None

    for threshold in thresholds:
        if math.isclose(
            value,
            threshold,
            rel_tol=0,
            abs_tol=1e-9,
        ):
            return threshold

    return value


def classify_wind(wind_mph, load_weight_lb):
    wind = normalize_measurement(
        wind_mph,
        (25, 35, 45, 55),
    )

    load = safe_number(load_weight_lb)

    if load is None or load < 0:
        raise ValueError("Invalid cargo load weight.")

    if wind is None:
        return (
            RiskLevel.UNKNOWN,
            "Wind speed is unavailable or invalid.",
        )

    if wind >= 55:
        return (
            RiskLevel.NO_TRAVEL,
            "Wind is at least 55 mph. No Travel for any load.",
        )

    if wind >= 45:
        if load > 30000:
            return (
                RiskLevel.NO_TRAVEL,
                "Wind is 45–54 mph and cargo exceeds 30,000 lb.",
            )

        return (
            RiskLevel.SEVERE,
            "Wind is between 45 and below 55 mph.",
        )

    if wind >= 35:
        if load > 40000:
            return (
                RiskLevel.SEVERE,
                "Wind is 35–44 mph and cargo exceeds 40,000 lb.",
            )

        return (
            RiskLevel.HIGH,
            "Wind is between 35 and below 45 mph.",
        )

    if wind >= 25:
        return (
            RiskLevel.MODERATE,
            "Wind is between 25 and below 35 mph.",
        )

    return (
        RiskLevel.LOW,
        "Wind is below 25 mph.",
    )


def classify_rain(rain_in_per_hour):
    rain = normalize_measurement(
        rain_in_per_hour,
        (0.10, 0.25, 0.50),
    )

    if rain is None:
        return (
            RiskLevel.UNKNOWN,
            "Rainfall is unavailable or invalid.",
        )

    if rain > 1.00:
        return (
            RiskLevel.NO_TRAVEL,
            "Rainfall exceeds 1.00 in/hr.",
        )

    if rain >= 0.50:
        return (
            RiskLevel.SEVERE,
            "Rainfall is between 0.50 and 1.00 in/hr.",
        )

    if rain >= 0.25:
        return (
            RiskLevel.HIGH,
            "Rainfall is between 0.25 and below 0.50 in/hr.",
        )

    if rain >= 0.10:
        return (
            RiskLevel.MODERATE,
            "Rainfall is between 0.10 and below 0.25 in/hr.",
        )

    return (
        RiskLevel.LOW,
        "Rainfall is below 0.10 in/hr.",
    )


def classify_snow(snow_in_per_hour):
    snow = normalize_measurement(
        snow_in_per_hour,
        (0.5, 1.0, 2.0),
    )

    if snow is None:
        return (
            RiskLevel.UNKNOWN,
            "Snowfall is unavailable or invalid.",
        )

    if snow > 3.0:
        return (
            RiskLevel.NO_TRAVEL,
            "Snowfall exceeds 3.0 in/hr.",
        )

    if snow >= 2.0:
        return (
            RiskLevel.SEVERE,
            "Snowfall is between 2.0 and 3.0 in/hr.",
        )

    if snow >= 1.0:
        return (
            RiskLevel.HIGH,
            "Snowfall is between 1.0 and below 2.0 in/hr.",
        )

    if snow >= 0.5:
        return (
            RiskLevel.MODERATE,
            "Snowfall is between 0.5 and below 1.0 in/hr.",
        )

    return (
        RiskLevel.LOW,
        "Snowfall is below 0.5 in/hr.",
    )


def highest_known_risk(levels):
    known = [level for level in levels if level != RiskLevel.UNKNOWN]

    if not known:
        return RiskLevel.UNKNOWN

    return max(
        known,
        key=RISK_SCORES.__getitem__,
    )


def combine_risk_levels(levels):
    levels = list(levels)

    if RiskLevel.NO_TRAVEL in levels:
        return RiskLevel.NO_TRAVEL

    if not levels or RiskLevel.UNKNOWN in levels:
        return RiskLevel.UNKNOWN

    return highest_known_risk(levels)


def make_hazard(level, reason):
    return {
        "level": level.value,
        "score": RISK_SCORES[level],
        "reason": reason,
    }


class RiskService:
    @staticmethod
    def calculate_checkpoint_risk(
        weather,
        load_weight_lb,
    ):
        weather = weather or {}

        wind_level, wind_reason = classify_wind(
            weather.get("wind_mph"),
            load_weight_lb,
        )

        rain_level, rain_reason = classify_rain(
            weather.get("rain_in_per_hour"),
        )

        snow_level, snow_reason = classify_snow(
            weather.get("snow_in_per_hour"),
        )

        hazards = {
            "wind": make_hazard(
                wind_level,
                wind_reason,
            ),
            "rain": make_hazard(
                rain_level,
                rain_reason,
            ),
            "snow": make_hazard(
                snow_level,
                snow_reason,
            ),
        }

        levels = [
            wind_level,
            rain_level,
            snow_level,
        ]

        level = combine_risk_levels(levels)

        known_max = highest_known_risk(levels)

        missing_fields = [
            field
            for field, hazard_level in (
                ("wind_mph", wind_level),
                ("rain_in_per_hour", rain_level),
                ("snow_in_per_hour", snow_level),
            )
            if hazard_level == RiskLevel.UNKNOWN
        ]

        explanations = [
            hazard["reason"]
            for hazard in hazards.values()
            if (level != RiskLevel.UNKNOWN and hazard["level"] == level.value)
        ]

        if missing_fields:
            explanations.append(
                "Some required weather measurements are unavailable or invalid."
            )

        return {
            "level": level.value,
            "score": RISK_SCORES[level],
            "known_max": known_max.value,
            "data_complete": not missing_fields,
            "missing_fields": missing_fields,
            "hazards": hazards,
            "explanation": " ".join(explanations),
        }
