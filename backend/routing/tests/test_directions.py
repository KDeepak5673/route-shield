from copy import deepcopy
from datetime import timedelta
from unittest.mock import patch

import flexpolyline
from django.test import SimpleTestCase
from django.utils import timezone

from routing.services.directions import DirectionsService
from routing.services.geometry import decode_polyline


def make_route(route_id, middle_lat=41.7):

    encoded = flexpolyline.encode(
        [
            (41.8781, -87.6298),
            (middle_lat, -88.2),
            (39.7392, -104.9903),
        ]
    )

    return {
        "id": route_id,
        "sections": [
            {
                "id": f"section-{route_id}",
                "polyline": encoded,
                "summary": {
                    "length": 1609344,
                    "duration": 55800,
                },
                "departure": {
                    "time": "2026-12-12T08:00:00Z",
                },
                "arrival": {
                    "time": "2026-12-12T23:30:00Z",
                },
                "actions": [],
                "notices": [],
            }
        ],
    }


class DirectionsTests(SimpleTestCase):
    def setUp(self):

        self.origin = {
            "lat": 41.8781,
            "lng": -87.6298,
        }

        self.destination = {
            "lat": 39.7392,
            "lng": -104.9903,
        }

        self.departure = timezone.now() + timedelta(hours=1)

    def test_polyline_coordinate_order(self):

        encoded = flexpolyline.encode(
            [
                (41.8781, -87.6298),
                (39.7392, -104.9903),
            ]
        )

        coordinates = decode_polyline(encoded)

        self.assertAlmostEqual(
            coordinates[0][0],
            -87.6298,
            places=5,
        )

        self.assertAlmostEqual(
            coordinates[0][1],
            41.8781,
            places=5,
        )

    def test_normalize_route(self):

        route = DirectionsService.normalize_route(make_route("route-1"))

        self.assertEqual(
            route["distance_miles"],
            1000,
        )

        self.assertEqual(
            route["duration_seconds"],
            55800,
        )

        self.assertEqual(
            route["geometry"]["type"],
            "LineString",
        )

    @patch("routing.services.directions.HereClient.get")
    def test_generate_three_routes(self, mock_get):

        mock_get.return_value = {
            "routes": [
                make_route("route-1", 41.7),
                make_route("route-2", 41.8),
                make_route("route-3", 41.9),
            ]
        }

        result = DirectionsService.get_routes(
            self.origin,
            self.destination,
            self.departure,
        )

        self.assertEqual(len(result["routes"]), 3)

        params = mock_get.call_args.args[1]

        self.assertEqual(
            params["transportMode"],
            "truck",
        )

        self.assertEqual(
            params["alternatives"],
            2,
        )

        mock_get.assert_called_once()

    @patch("routing.services.directions.HereClient.get")
    def test_duplicate_routes_removed(self, mock_get):

        first = make_route("route-1")

        duplicate = deepcopy(first)
        duplicate["id"] = "route-2"

        mock_get.return_value = {"routes": [first, duplicate]}

        result = DirectionsService.get_routes(
            self.origin,
            self.destination,
            self.departure,
        )

        self.assertEqual(len(result["routes"]), 1)

        self.assertTrue(result["warnings"])

        self.assertEqual(mock_get.call_count, 2)

    def test_critical_notice(self):

        route = make_route("route-1")

        route["sections"][0]["notices"] = [
            {
                "severity": "critical",
                "code": "testRestriction",
            }
        ]

        result = DirectionsService.normalize_route(route)

        self.assertTrue(result["critical_violation"])
