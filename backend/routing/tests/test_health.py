from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase


class HealthCheckTests(APITestCase):
    def test_health_endpoint_returns_success(self):
        response = self.client.get(reverse("routing:health_check"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.assertEqual(response.data["status"], "healthy")

        self.assertEqual(response.data["service"], "RouteShield API")

        self.assertIn("timestamp", response.data)
