from datetime import UTC, datetime

from django.conf import settings

from routing.constants import (
    MAX_ROUTE_OPTIONS,
    METERS_PER_MILE,
)
from routing.exceptions import (
    ProviderError,
    ProviderRateLimit,
    ProviderUnavailable,
)

from .geometry import (
    create_linestring,
    decode_polyline,
    geometry_signature,
)
from .here_client import HereClient


class DirectionsService:
    @staticmethod
    def to_utc(timestamp):

        if not timestamp:
            return None

        return datetime.fromisoformat(timestamp).astimezone(UTC).isoformat()

    @classmethod
    def normalize_route(cls, route):

        coordinates = []
        sections = []
        notices = list(route.get("notices", []))

        total_distance = 0
        total_duration = 0

        for section in route["sections"]:
            summary = section["summary"]

            section_coordinates = decode_polyline(section["polyline"])

            if not section_coordinates:
                raise ValueError("Empty section geometry.")

            distance = summary["length"]
            duration = summary["duration"]

            total_distance += distance
            total_duration += duration

            if coordinates and coordinates[-1] == section_coordinates[0]:
                coordinates.extend(section_coordinates[1:])
            else:
                coordinates.extend(section_coordinates)

            departure = cls.to_utc(section["departure"]["time"])

            arrival = cls.to_utc(section["arrival"]["time"])

            section_notices = section.get("notices", [])

            notices.extend(section_notices)

            sections.append(
                {
                    "id": section["id"],
                    "distance_meters": distance,
                    "duration_seconds": duration,
                    "departure_time": departure,
                    "arrival_time": arrival,
                    "geometry": create_linestring(section_coordinates),
                    "travel_summary": section.get(
                        "travelSummary",
                        summary,
                    ),
                    "actions": section.get("actions", []),
                    "notices": section_notices,
                }
            )

        if not sections or total_distance <= 0:
            raise ValueError("Invalid or empty route.")

        labels = [
            label["name"]["value"]
            for label in route.get("routeLabels", [])
            if label.get("name", {}).get("value")
        ]

        critical_violation = any(
            str(notice.get("severity", "")).lower() == "critical" for notice in notices
        )

        return {
            "id": route["id"],
            "description": ", ".join(labels),
            "distance_meters": total_distance,
            "distance_miles": round(
                total_distance / METERS_PER_MILE,
                2,
            ),
            "duration_seconds": total_duration,
            "departure_time": sections[0]["departure_time"],
            "arrival_time": sections[-1]["arrival_time"],
            "geometry": create_linestring(coordinates),
            "sections": sections,
            "notices": notices,
            "critical_violation": critical_violation,
        }

    @classmethod
    def get_routes(
        cls,
        origin,
        destination,
        departure_time,
    ):

        params = {
            "transportMode": "truck",
            "routingMode": "fast",
            "origin": f"{origin['lat']},{origin['lng']}",
            "destination": (f"{destination['lat']},{destination['lng']}"),
            "alternatives": settings.HERE_MAX_ALTERNATIVES,
            "return": ("polyline,summary,travelSummary,actions,routeLabels"),
            "departureTime": (departure_time.astimezone(UTC).isoformat()),
            "avoid[features]": "dirtRoad",
        }

        routes = []
        signatures = set()
        warnings = []

        def collect_routes(response):

            for raw_route in response.get("routes", []):
                try:
                    route = cls.normalize_route(raw_route)

                except (KeyError, IndexError, TypeError, ValueError) as exc:
                    raise ProviderError("HERE returned malformed route data.") from exc

                signature = geometry_signature(route["geometry"]["coordinates"])

                if signature in signatures:
                    continue

                signatures.add(signature)

                route["name"] = f"Route {len(routes) + 1}"

                routes.append(route)

                if len(routes) == MAX_ROUTE_OPTIONS:
                    break

        response = HereClient.get(
            settings.HERE_ROUTING_URL,
            params,
        )

        collect_routes(response)

        # Try one additional routing preference if needed.
        if len(routes) < MAX_ROUTE_OPTIONS:
            try:
                response = HereClient.get(
                    settings.HERE_ROUTING_URL,
                    {
                        **params,
                        "routingMode": "short",
                    },
                )

                collect_routes(response)

            except (
                ProviderError,
                ProviderUnavailable,
                ProviderRateLimit,
            ):
                warnings.append("Additional alternatives could not be calculated.")

        if len(routes) < MAX_ROUTE_OPTIONS:
            warnings.append(
                f"Only {len(routes)} distinct route(s) were available for this trip."
            )

        return {
            "routes": routes,
            "warnings": warnings,
        }
