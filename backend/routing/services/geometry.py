import hashlib
import json

import flexpolyline
import math
from bisect import bisect_right

from pyproj import Geod

def decode_polyline(encoded):

    points = flexpolyline.decode(encoded)

    return [[point[1], point[0]] for point in points]


def create_linestring(coordinates):

    if len(coordinates) < 2:
        raise ValueError("A route must contain at least two coordinates.")

    return {
        "type": "LineString",
        "coordinates": coordinates,
    }


def geometry_signature(coordinates):

    normalized = [[round(lng, 5), round(lat, 5)] for lng, lat in coordinates]

    serialized = json.dumps(
        normalized,
        separators=(",", ":"),
    )

    return hashlib.sha256(serialized.encode()).hexdigest()

GEOD = Geod(ellps="WGS84")


def geodesic_distance(start, end):

    lng1, lat1 = start
    lng2, lat2 = end

    _, _, distance = GEOD.inv(
        lng1,
        lat1,
        lng2,
        lat2,
    )

    return distance


def cumulative_distances(coordinates):

    if len(coordinates) < 2:
        raise ValueError(
            "At least two coordinates are required."
        )

    distances = [0.0]

    for index in range(1, len(coordinates)):

        distance = geodesic_distance(
            coordinates[index - 1],
            coordinates[index],
        )

        if not math.isfinite(distance) or distance < 0:
            raise ValueError("Invalid route geometry.")

        distances.append(
            distances[-1] + distance
        )

    return distances


def interpolate_coordinate(
    coordinates,
    distances,
    target_distance,
):

    if target_distance <= 0:
        return list(coordinates[0])

    if target_distance >= distances[-1]:
        return list(coordinates[-1])

    index = bisect_right(
        distances,
        target_distance,
    ) - 1

    start = coordinates[index]
    end = coordinates[index + 1]

    remaining_distance = (
        target_distance - distances[index]
    )

    lng1, lat1 = start
    lng2, lat2 = end

    azimuth, _, _ = GEOD.inv(
        lng1,
        lat1,
        lng2,
        lat2,
    )

    lng, lat, _ = GEOD.fwd(
        lng1,
        lat1,
        azimuth,
        remaining_distance,
    )

    return [lng, lat]