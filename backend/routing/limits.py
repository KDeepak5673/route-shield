"""Conservative assessment-demo ceilings, independent of the caller's Origin."""

import time
from functools import wraps
from threading import BoundedSemaphore

from django.conf import settings
from django.core.cache import caches
from redis.exceptions import RedisError
from rest_framework.exceptions import Throttled

from .exceptions import ProviderUnavailable

# One heavy job per Gunicorn worker. Leave threads free for health and search.
_heavy = BoundedSemaphore(1)
_PER_MINUTE = {"location": 30, "trip": 4, "corridor": 10}


def reserve(scope, count, limit, seconds):
    """Use cache add/incr rather than read-modify-write across workers."""
    now = int(time.time())
    key = f"{scope}:{now // seconds}"
    remaining = seconds - now % seconds
    store = caches["limits"]
    if not store.add(key, count, timeout=remaining + 2):
        try:
            count = store.incr(key, count)
        except ValueError as exc:
            raise ProviderUnavailable() from exc
    if count > limit:
        raise Throttled(wait=remaining)


def provider_budget(provider, units):
    if not settings.ON_RENDER:
        return
    minute, day = {"weather": (500, 5000), "here": (60, 800)}[provider]
    reserve(provider, units, minute, 60)
    reserve(provider, units, day, 86400)


def protect(group):
    def decorate(view):
        @wraps(view)
        def guarded(request, *args, **kwargs):
            if not settings.ON_RENDER:
                return view(request, *args, **kwargs)
            # A proxy address may be shared. Never trust client-supplied XFF.
            peer = request.META.get("REMOTE_ADDR", "unknown")
            try:
                reserve(f"{group}:{peer}", 1, _PER_MINUTE[group], 60)
                if group == "location":
                    return view(request, *args, **kwargs)
                if not _heavy.acquire(blocking=False):
                    raise Throttled(wait=3)
                try:
                    return view(request, *args, **kwargs)
                finally:
                    _heavy.release()
            except RedisError:
                # Never bypass a shared quota on a cache outage.
                raise ProviderUnavailable("Service temporarily unavailable.") from None

        return guarded

    return decorate
