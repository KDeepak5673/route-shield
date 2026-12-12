from datetime import timedelta

from django.test import SimpleTestCase
from django.utils import timezone

from routing.serializers import RouteRequestSerializer


class RouteSerializerTests(SimpleTestCase):
    def setUp(self):

        self.payload = {
            "origin": {
                "name": "Chicago",
                "lat": 41.8781,
                "lng": -87.6298,
            },
            "destination": {
                "name": "Denver",
                "lat": 39.7392,
                "lng": -104.9903,
            },
            "departure_time": (timezone.now() + timedelta(hours=1)).isoformat(),
            "load_weight_lb": 35000,
            "checkpoint_interval_miles": 25,
        }

    def test_valid_request(self):

        serializer = RouteRequestSerializer(data=self.payload)

        self.assertTrue(
            serializer.is_valid(),
            serializer.errors,
        )

    def test_negative_load(self):

        self.payload["load_weight_lb"] = -100

        serializer = RouteRequestSerializer(data=self.payload)

        self.assertFalse(serializer.is_valid())

    def test_invalid_interval(self):

        self.payload["checkpoint_interval_miles"] = 15

        serializer = RouteRequestSerializer(data=self.payload)

        self.assertFalse(serializer.is_valid())

    def test_same_origin_destination(self):

        self.payload["destination"] = self.payload["origin"]

        serializer = RouteRequestSerializer(data=self.payload)

        self.assertFalse(serializer.is_valid())

    def test_past_departure(self):

        self.payload["departure_time"] = (
            timezone.now() - timedelta(hours=1)
        ).isoformat()

        serializer = RouteRequestSerializer(data=self.payload)

        self.assertFalse(serializer.is_valid())
