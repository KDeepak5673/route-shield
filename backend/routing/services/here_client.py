import logging

import httpx
from django.conf import settings

from routing.exceptions import (
    ProviderError,
    ProviderRateLimit,
    ProviderUnavailable,
)
from routing.limits import provider_budget

logger = logging.getLogger(__name__)


class HereClient:
    @staticmethod
    def get(url, params=None):

        if not settings.HERE_API_KEY:
            raise ProviderUnavailable("Routing provider is not configured.")

        provider_budget("here", 1)
        request_params = {
            **(params or {}),
            "apiKey": settings.HERE_API_KEY,
        }

        try:
            response = httpx.get(
                url,
                params=request_params,
                timeout=settings.HERE_REQUEST_TIMEOUT,
            )

        except httpx.TimeoutException as exc:
            raise ProviderUnavailable("HERE API request timed out.") from exc

        except httpx.RequestError as exc:
            raise ProviderUnavailable("Unable to connect to HERE API.") from exc

        if response.status_code == 429:
            raise ProviderRateLimit()

        if response.status_code in (401, 403):
            logger.error(
                "HERE authentication failed: %s",
                response.status_code,
            )

            raise ProviderUnavailable(
                "HERE API credentials or permissions are invalid."
            )

        if response.status_code >= 500:
            raise ProviderUnavailable()

        if not response.is_success:
            logger.warning(
                "HERE request failed: %s",
                response.status_code,
            )

            raise ProviderError("HERE could not process the request.")

        try:
            data = response.json()

        except ValueError as exc:
            raise ProviderError("HERE returned an invalid response.") from exc

        if not isinstance(data, dict):
            raise ProviderError("Unexpected HERE response format.")

        return data
