from rest_framework.exceptions import APIException


class ProviderError(APIException):
    status_code = 502
    default_detail = "The external API returned an error."
    default_code = "provider_error"


class ProviderUnavailable(APIException):
    status_code = 503
    default_detail = "The external API is temporarily unavailable."
    default_code = "provider_unavailable"


class ProviderRateLimit(APIException):
    status_code = 429
    default_detail = "API request limit reached. Try again later."
    default_code = "provider_rate_limit"
