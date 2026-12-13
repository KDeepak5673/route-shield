import logging

from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, throttle_classes
from rest_framework.parsers import JSONParser
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from .exceptions import ProviderError
from .serializers import (
    CorridorRequestSerializer,
    LocationSearchSerializer,
    RouteRequestSerializer,
)
from .services.checkpoints import CheckpointService
from .services.corridor import sample_corridor
from .services.corridor_forecast import corridor_forecast
from .services.directions import DirectionsService
from .services.geocoding import GeocodingService
from .services.recommendation import RecommendationService
from .services.route_risk import RouteRiskService
from .services.weather import WeatherService

logger = logging.getLogger(__name__)


@api_view(["GET"])
def health_check(request):
    return Response(
        {
            "status": "healthy",
            "service": "RouteShield API",
            "version": "1.0.0",
            "message": "Backend is running successfully",
            "timestamp": timezone.now().isoformat(),
        },
        status=status.HTTP_200_OK,
    )


@api_view(["GET"])
def search_locations(request):

    serializer = LocationSearchSerializer(data=request.query_params)

    serializer.is_valid(raise_exception=True)

    locations = GeocodingService.autocomplete(
        query=serializer.validated_data["q"],
        limit=serializer.validated_data["limit"],
    )

    return Response(
        {
            "count": len(locations),
            "locations": locations,
        }
    )


@api_view(["GET"])
def geocode_location(request):

    serializer = LocationSearchSerializer(data=request.query_params)

    serializer.is_valid(raise_exception=True)

    locations = GeocodingService.geocode(serializer.validated_data["q"])

    return Response(
        {
            "count": len(locations),
            "locations": locations,
        }
    )


def build_route_response(data):

    result = DirectionsService.get_routes(
        origin=data["origin"],
        destination=data["destination"],
        departure_time=data["departure_time"],
    )

    interval = data["checkpoint_interval_miles"]

    for route in result["routes"]:
        try:
            checkpoints = CheckpointService.generate(
                route,
                interval,
            )

        except (
            ValueError,
            KeyError,
            TypeError,
            IndexError,
        ) as exc:
            logger.warning("Unable to generate route checkpoints.")

            raise ProviderError(
                "Unable to process route geometry or travel timestamps."
            ) from exc

        route["checkpoints"] = checkpoints

        route["checkpoint_count"] = len(checkpoints)

        route["checkpoint_interval_miles"] = interval

        methods = {checkpoint["eta_method"] for checkpoint in checkpoints}

        route["eta_method"] = next(iter(methods)) if len(methods) == 1 else "mixed"

    return {
        "origin": data["origin"],
        "destination": data["destination"],
        "departure_time": data["departure_time"],
        "load_weight_lb": data["load_weight_lb"],
        "checkpoint_interval_miles": interval,
        "route_count": len(result["routes"]),
        "routes": result["routes"],
        "warnings": result["warnings"],
    }


@api_view(["POST"])
def generate_routes(request):

    serializer = RouteRequestSerializer(data=request.data)

    serializer.is_valid(raise_exception=True)

    result = build_route_response(serializer.validated_data)

    return Response(
        result,
        status=status.HTTP_200_OK,
    )


@api_view(["POST"])
def analyze_trip(request):
    serializer = RouteRequestSerializer(data=request.data)

    serializer.is_valid(raise_exception=True)

    result = build_route_response(serializer.validated_data)

    weather_warnings = WeatherService.enrich_routes(result["routes"])

    result["warnings"].extend(weather_warnings)

    try:
        risk_warnings = RouteRiskService.assess_routes(
            result["routes"],
            result["load_weight_lb"],
        )

    except (
        ValueError,
        KeyError,
        TypeError,
        IndexError,
    ) as exc:
        logger.warning(
            "Unable to calculate route risk: %s",
            exc,
        )

        raise ProviderError("Unable to calculate route risk.") from exc

    result["warnings"].extend(risk_warnings)

    result["weather_source"] = "Open-Meteo"
    result["weather_analyzed"] = True

    result["weather_complete"] = bool(result["routes"]) and all(
        route["weather_complete"] for route in result["routes"]
    )

    result["risk_analyzed"] = True

    result["risk_complete"] = bool(result["routes"]) and all(
        route["risk_summary"]["assessment_complete"] for route in result["routes"]
    )

    result["analysis_timestamp"] = timezone.now().isoformat()

    result["recommendation"] = RecommendationService.recommend(result["routes"])

    recommendation = result["recommendation"]

    if recommendation["status"] != "RECOMMENDED":
        result["warnings"].append(recommendation["explanation"])

    # This optional map feature must never invalidate an assessed trip.
    try:
        result["forecast_corridor"] = sample_corridor(result["routes"])
    except Exception:
        logger.exception("Unable to sample forecast corridor.")
        result["forecast_corridor"] = {
            "status": "UNAVAILABLE",
            "sample_count": 0,
            "points": [],
        }
        result["warnings"].append("Forecast corridor is unavailable.")

    return Response(
        result,
        status=status.HTTP_200_OK,
    )


class CorridorThrottle(SimpleRateThrottle):
    scope = "corridor"
    rate = "10/min"

    def get_cache_key(self, request, view):
        return self.cache_format % {
            "scope": self.scope,
            "ident": request.META.get("REMOTE_ADDR", "unknown"),
        }


@api_view(["POST"])
@parser_classes([JSONParser])
@throttle_classes([CorridorThrottle])
def forecast_corridor(request):
    requested_at = timezone.now()
    if int(request.META.get("CONTENT_LENGTH") or 0) > 128 * 1024:
        return Response(
            {"detail": "Corridor request exceeds 128 KiB."},
            status=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
        )
    if request.query_params:
        return Response(
            {"detail": "Query parameters are not supported."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    serializer = CorridorRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    return Response(
        corridor_forecast(serializer.validated_data["points"], requested_at)
    )
