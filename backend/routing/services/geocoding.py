import hashlib

from django.conf import settings
from django.core.cache import cache

from .here_client import HereClient


class GeocodingService:
    @staticmethod
    def normalize_locations(items):

        locations = []

        for item in items:
            position = item.get("position")

            if not position:
                continue

            if "lat" not in position or "lng" not in position:
                continue

            address = item.get("address") or {}

            locations.append(
                {
                    "id": item.get("id"),
                    "name": address.get(
                        "label",
                        item.get("title", "Unknown location"),
                    ),
                    "title": item.get("title"),
                    "lat": position["lat"],
                    "lng": position["lng"],
                    "city": address.get("city"),
                    "state": address.get("state"),
                    "country": address.get("countryName"),
                    "result_type": item.get("resultType"),
                }
            )

        return locations

    @classmethod
    def autocomplete(cls, query, limit=5):

        query = query.strip()

        if len(query) < 3:
            return []

        cache_input = (
            f"{query.lower()}:{limit}:"
            f"{settings.HERE_SEARCH_CENTER}:"
            f"{settings.HERE_COUNTRY_CODE}"
        )

        cache_key = "autosuggest:" + hashlib.sha256(cache_input.encode()).hexdigest()

        cached = cache.get(cache_key)

        if cached is not None:
            return cached

        response = HereClient.get(
            settings.HERE_AUTOSUGGEST_URL,
            {
                "q": query,
                "at": settings.HERE_SEARCH_CENTER,
                "in": (f"countryCode:{settings.HERE_COUNTRY_CODE}"),
                "limit": limit,
                "lang": "en-US",
            },
        )

        locations = cls.normalize_locations(response.get("items", []))

        cache.set(cache_key, locations, timeout=300)

        return locations

    @classmethod
    def geocode(cls, query):

        response = HereClient.get(
            settings.HERE_GEOCODING_URL,
            {
                "q": query,
                "in": (f"countryCode:{settings.HERE_COUNTRY_CODE}"),
                "limit": 5,
                "lang": "en-US",
            },
        )

        return cls.normalize_locations(response.get("items", []))
