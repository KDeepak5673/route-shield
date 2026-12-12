from unittest.mock import patch

from django.core.cache import cache
from django.test import SimpleTestCase

from routing.services.geocoding import GeocodingService


class GeocodingTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def test_normalize_locations(self):

        items = [
            {
                "id": "location-1",
                "title": "Chicago",
                "position": {
                    "lat": 41.8781,
                    "lng": -87.6298,
                },
                "address": {
                    "label": "Chicago, Illinois, USA",
                    "city": "Chicago",
                    "state": "Illinois",
                },
            }
        ]

        result = GeocodingService.normalize_locations(items)

        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["lat"], 41.8781)
        self.assertEqual(result[0]["lng"], -87.6298)

    def test_ignore_results_without_coordinates(self):

        items = [
            {
                "title": "Restaurant",
                "resultType": "categoryQuery",
            }
        ]

        result = GeocodingService.normalize_locations(items)

        self.assertEqual(result, [])

    @patch("routing.services.geocoding.HereClient.get")
    def test_autocomplete_cache(self, mock_get):

        mock_get.return_value = {
            "items": [
                {
                    "id": "location-1",
                    "title": "Chicago",
                    "position": {
                        "lat": 41.8781,
                        "lng": -87.6298,
                    },
                }
            ]
        }

        first = GeocodingService.autocomplete("Chicago")
        second = GeocodingService.autocomplete("Chicago")

        self.assertEqual(first, second)
        self.assertEqual(mock_get.call_count, 1)

    @patch("routing.services.geocoding.HereClient.get")
    def test_short_query(self, mock_get):

        result = GeocodingService.autocomplete("Ch")

        self.assertEqual(result, [])
        mock_get.assert_not_called()
