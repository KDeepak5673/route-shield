from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

import logging

from .services.checkpoints import CheckpointService
from .exceptions import ProviderError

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


from rest_framework.decorators import api_view

from .serializers import (
    LocationSearchSerializer,
    RouteRequestSerializer,
)
from .services.directions import DirectionsService
from .services.geocoding import GeocodingService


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


@api_view(["POST"])
def generate_routes(request):

    serializer = RouteRequestSerializer(
        data=request.data
    )

    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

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

            logger.warning(
                "Unable to generate route checkpoints."
            )

            raise ProviderError(
                "Unable to process the route geometry "
                "or travel timestamps."
            ) from exc

        route["checkpoints"] = checkpoints

        route["checkpoint_count"] = len(
            checkpoints
        )

        route["checkpoint_interval_miles"] = interval

        methods = {
            checkpoint["eta_method"]
            for checkpoint in checkpoints
        }

        route["eta_method"] = (
            next(iter(methods))
            if len(methods) == 1
            else "mixed"
        )

    return Response(
        {
            "origin": data["origin"],
            "destination": data["destination"],
            "departure_time": data["departure_time"],
            "load_weight_lb": data["load_weight_lb"],
            "checkpoint_interval_miles": interval,
            "route_count": len(result["routes"]),
            "routes": result["routes"],
            "warnings": result["warnings"],
        },
        status=status.HTTP_200_OK,
    )