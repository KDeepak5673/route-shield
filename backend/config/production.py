"""Checks for the stateless Render API. Never interpolate environment values in errors."""

import re
from urllib.parse import urlsplit

from django.core.exceptions import ImproperlyConfigured


def validate_production(secret, debug, hosts, origins, here_key):
    if debug:
        raise ImproperlyConfigured("DJANGO_DEBUG must be False on Render.")
    if (
        len(secret) < 50
        or len(set(secret)) < 5
        or secret.startswith("django-insecure-")
    ):
        raise ImproperlyConfigured("Set a strong production DJANGO_SECRET_KEY.")
    if not here_key.strip():
        raise ImproperlyConfigured("HERE_API_KEY is required on Render.")
    label = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
    domain = rf"{label}(?:\.{label})+"
    if not hosts or any(not re.fullmatch(domain, h) for h in hosts):
        raise ImproperlyConfigured("Set exact DJANGO_ALLOWED_HOSTS.")
    if not origins or any(not re.fullmatch("https://" + domain, o) for o in origins):
        raise ImproperlyConfigured("Set exact HTTPS CORS_ALLOWED_ORIGINS.")


def production_cache(url, local):
    if not url:
        # Keep quota keys separate from bulk forecast eviction.
        return {
            "default": local,
            "limits": {**local, "LOCATION": "route-shield-limits"},
        }
    parsed = urlsplit(url)
    if (
        parsed.scheme not in ("redis", "rediss")
        or not parsed.hostname
        or parsed.query
        or parsed.fragment
    ):
        raise ImproperlyConfigured("Invalid private REDIS_URL.")
    return {
        alias: {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": url,
            "KEY_PREFIX": f"routeshield:{alias}",
            "TIMEOUT": local["TIMEOUT"],
            "OPTIONS": {"socket_connect_timeout": 2, "socket_timeout": 2},
        }
        for alias in ("default", "limits")
    }
