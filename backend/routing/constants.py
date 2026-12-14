from enum import StrEnum

METERS_PER_MILE = 1609.344

MAX_ROUTE_OPTIONS = 3

CHECKPOINT_INTERVALS = (10, 25, 50)

DEFAULT_CHECKPOINT_INTERVAL = 25

WEATHER_HOURLY_VARIABLES = (
    "temperature_2m",
    "wind_speed_10m",
    "wind_gusts_10m",
    "rain",
    "showers",
    "snowfall",
    "weather_code",
)

WEATHER_REQUIRED_FIELDS = (
    "wind_mph",
    "rain_in_per_hour",
    "snow_in_per_hour",
)


class RiskLevel(StrEnum):
    LOW = "LOW"
    MODERATE = "MODERATE"
    HIGH = "HIGH"
    SEVERE = "SEVERE"
    NO_TRAVEL = "NO_TRAVEL"
    UNKNOWN = "UNKNOWN"


RISK_SCORES = {
    RiskLevel.LOW: 0,
    RiskLevel.MODERATE: 1,
    RiskLevel.HIGH: 2,
    RiskLevel.SEVERE: 3,
    RiskLevel.NO_TRAVEL: 4,
    RiskLevel.UNKNOWN: None,
}

RECOMMENDATION_CRITERIA = (
    "severe_miles",
    "high_miles",
    "average_risk",
    "duration_seconds",
)

RECOMMENDATION_CRITERION_LABELS = {
    "severe_miles": "Fewest Severe miles",
    "high_miles": "Fewest High miles",
    "average_risk": "Lowest average risk",
    "duration_seconds": "Shortest travel time",
}

CORRIDOR_SPACING_MILES = 25
CORRIDOR_MAX_SAMPLES = 120
CORRIDOR_MAX_VERTICES = 250_000
CORRIDOR_HORIZON_HOURS = 48
