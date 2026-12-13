from routing.constants import METERS_PER_MILE


def make_route(distance_miles=100):

    return {
        "id": "test-route",
        "name": "Route 1",
        "distance_meters": (distance_miles * METERS_PER_MILE),
        "sections": [
            {
                "id": "section-1",
                "distance_meters": (distance_miles * METERS_PER_MILE),
                "departure_time": "2027-01-01T08:00:00Z",
                "arrival_time": "2027-01-01T10:00:00Z",
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [-100, 40],
                        [-99.5, 40],
                        [-99, 40],
                    ],
                },
                "actions": [],
            }
        ],
    }
