from datetime import UTC, datetime, timedelta

from routing.constants import METERS_PER_MILE
from routing.services.checkpoints import (
    CheckpointService,
)


def make_risk_route(
    distance_miles=60,
    departure=None,
):
    departure = departure or datetime(
        2027,
        1,
        1,
        8,
        tzinfo=UTC,
    )

    arrival = departure + timedelta(hours=2)

    distance = distance_miles * METERS_PER_MILE

    geometry = {
        "type": "LineString",
        "coordinates": [
            [-100, 40],
            [-99.5, 40.3],
            [-99, 40],
        ],
    }

    route = {
        "id": "test-risk-route",
        "name": "Route 1",
        "description": "Synthetic test route",
        "distance_meters": distance,
        "distance_miles": distance_miles,
        "duration_seconds": 7200,
        "departure_time": departure.isoformat(),
        "arrival_time": arrival.isoformat(),
        "geometry": geometry,
        "notices": [],
        "critical_violation": False,
        "sections": [
            {
                "id": "section-1",
                "distance_meters": distance,
                "duration_seconds": 7200,
                "departure_time": departure.isoformat(),
                "arrival_time": arrival.isoformat(),
                "geometry": geometry,
                "actions": [],
            }
        ],
    }

    route["checkpoints"] = CheckpointService.generate(
        route,
        25,
    )

    return route


def set_checkpoint_weather(route, wind_values):
    for checkpoint, wind in zip(
        route["checkpoints"],
        wind_values,
        strict=True,
    ):
        checkpoint["weather"] = {
            "wind_mph": wind,
            "rain_in_per_hour": 0,
            "snow_in_per_hour": 0,
        }

    return route
