import hashlib
import json

import flexpolyline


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
