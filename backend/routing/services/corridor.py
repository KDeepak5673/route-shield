"""Road-distance samples for visualization, independent of risk checkpoints."""

from dataclasses import dataclass

from routing.constants import (
    CORRIDOR_MAX_SAMPLES,
    CORRIDOR_MAX_VERTICES,
    CORRIDOR_SPACING_MILES,
    MAX_ROUTE_OPTIONS,
    METERS_PER_MILE,
)

from .geometry import cumulative_distances, interpolate_coordinate
from .weather import location_key


def _validate(lng, lat):
    if any(type(v) not in (int, float) for v in (lng, lat)) or not (
        -180 <= lng <= 180 and -90 <= lat <= 90
    ):
        raise ValueError("Invalid corridor coordinate.")


def coordinate_key(lng, lat):
    _validate(lng, lat)
    lat, lng = location_key(lat, lng)
    # Canonicalize signed zero and equivalent antimeridian/pole positions.
    if abs(lat) == 90:
        lng = 0
    elif lng == 180:
        lng = -180
    return lat or 0.0, lng or 0.0


@dataclass
class Path:
    coordinates: tuple
    distances: list
    route_ids: list
    intervals: int = 1

    @property
    def gap(self):
        return self.distances[-1] / self.intervals


def _paths(routes, prepared):
    if not 1 <= len(routes) <= MAX_ROUTE_OPTIONS:
        raise ValueError("Expected one to three routes.")
    remaining = CORRIDOR_MAX_VERTICES
    paths = {}
    for index, route in enumerate(routes):
        geometry = route["geometry"]
        parts = geometry["coordinates"]
        if geometry["type"] == "LineString":
            parts = [parts]
        elif geometry["type"] != "MultiLineString" or not parts:
            raise ValueError("Missing road geometry.")
        # Join connected parts only. Never interpolate across a geographic gap.
        lines = []
        for part in parts:
            remaining -= len(part)
            if len(part) < 2 or remaining < 0:
                raise ValueError("Invalid corridor geometry size.")
            for lng, lat in part:
                _validate(lng, lat)
            if lines and lines[-1][-1] == tuple(part[0]):
                lines[-1].extend(map(tuple, part[1:]))
            else:
                lines.append(list(map(tuple, part)))
        for line in lines:
            key = tuple(line)
            if key not in paths:
                # Only a matching single section has the same cumulative axis.
                sections = prepared[index][0] if prepared is not None else []
                if (
                    len(sections) == 1
                    and geometry["type"] == "LineString"
                    and sections[0]["coordinates"] == geometry["coordinates"]
                ):
                    distances = sections[0]["cumulative"]
                else:
                    distances = cumulative_distances(key)
                paths[key] = Path(key, distances, [])
            if route["id"] not in paths[key].route_ids:
                paths[key].route_ids.append(route["id"])
    return list(paths.values())


def sample_corridor(routes, *, max_samples=CORRIDOR_MAX_SAMPLES, prepared=None):
    paths = _paths(routes, prepared)
    endpoints = {coordinate_key(*p.coordinates[i]) for p in paths for i in (0, -1)}
    if len(endpoints) > max_samples:
        raise ValueError("Insufficient budget for all endpoints.")

    # Each additional interval costs at most one interior point. Allocate the
    # next slot to the largest remaining gap, bounded even for very long roads.
    target = CORRIDOR_SPACING_MILES * METERS_PER_MILE
    for _ in range(max_samples - len(endpoints)):
        longest = max(paths, key=lambda p: p.gap)
        if longest.gap <= target:
            break
        longest.intervals += 1
    spacing = max(target, max(p.gap for p in paths))
    points = {}
    for path in paths:
        for i in range(path.intervals + 1):
            distance = path.distances[-1] if i == path.intervals else i * spacing
            xy = interpolate_coordinate(path.coordinates, path.distances, distance)
            lat, lng = coordinate_key(*xy)
            point = points.setdefault(
                (lat, lng),
                {
                    "id": f"p{lat:.5f}_{lng:.5f}",
                    "lat": lat,
                    "lng": lng,
                    "route_ids": [],
                },
            )
            for route_id in path.route_ids:
                if route_id not in point["route_ids"]:
                    point["route_ids"].append(route_id)
    return {
        "status": "AVAILABLE",
        "target_spacing_miles": CORRIDOR_SPACING_MILES,
        "effective_spacing_miles": spacing / METERS_PER_MILE,
        "max_samples": max_samples,
        "sample_count": len(points),
        "points": list(points.values()),
    }
