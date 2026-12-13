import math
import re

from django.utils import timezone
from rest_framework import serializers

from .constants import CHECKPOINT_INTERVALS, CORRIDOR_MAX_SAMPLES, MAX_ROUTE_OPTIONS
from .services.corridor import coordinate_key


class LocationSearchSerializer(serializers.Serializer):
    q = serializers.CharField(
        min_length=3,
        max_length=200,
        trim_whitespace=True,
    )

    limit = serializers.IntegerField(
        min_value=1,
        max_value=10,
        default=5,
        required=False,
    )


class LocationSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=300)

    lat = serializers.FloatField(
        min_value=-90,
        max_value=90,
    )

    lng = serializers.FloatField(
        min_value=-180,
        max_value=180,
    )

    def validate_lat(self, value):

        if not math.isfinite(value):
            raise serializers.ValidationError("Invalid latitude.")

        return value

    def validate_lng(self, value):

        if not math.isfinite(value):
            raise serializers.ValidationError("Invalid longitude.")

        return value


class TimezoneDateTimeField(serializers.DateTimeField):
    def to_internal_value(self, value):

        if isinstance(value, str) and not re.search(r"(Z|[+-]\d{2}:\d{2})$", value):
            raise serializers.ValidationError("Include a timezone offset or Z for UTC.")

        return super().to_internal_value(value)


class RouteRequestSerializer(serializers.Serializer):
    origin = LocationSerializer()

    destination = LocationSerializer()

    departure_time = TimezoneDateTimeField()

    load_weight_lb = serializers.FloatField(
        min_value=0,
    )

    checkpoint_interval_miles = serializers.ChoiceField(
        choices=CHECKPOINT_INTERVALS,
        default=25,
        required=False,
    )

    def validate_departure_time(self, value):

        if value <= timezone.now():
            raise serializers.ValidationError("Departure time must be in the future.")

        return value

    def validate_load_weight_lb(self, value):

        if not math.isfinite(value):
            raise serializers.ValidationError("Load weight must be finite.")

        return value

    def validate(self, attrs):

        origin = attrs["origin"]
        destination = attrs["destination"]

        if origin["lat"] == destination["lat"] and origin["lng"] == destination["lng"]:
            raise serializers.ValidationError(
                "Origin and destination must be different."
            )

        return attrs


class CorridorPointSerializer(serializers.Serializer):
    id = serializers.RegexField(
        r"\A[A-Za-z0-9_-][A-Za-z0-9_.-]{0,63}\Z", trim_whitespace=False
    )
    lat = serializers.FloatField()
    lng = serializers.FloatField()
    # Accept the analysis descriptor directly. Membership is never trusted or used.
    route_ids = serializers.ListField(
        child=serializers.CharField(max_length=128),
        max_length=MAX_ROUTE_OPTIONS,
        required=False,
    )

    def to_internal_value(self, data):
        if not isinstance(data, dict) or data.keys() - self.fields.keys():
            raise serializers.ValidationError(
                "Expected a corridor point with supported fields."
            )
        route_ids = data.get("route_ids", [])
        if (
            not isinstance(route_ids, list)
            or len(route_ids) > MAX_ROUTE_OPTIONS
            or not all(isinstance(i, str) for i in route_ids)
        ):
            raise serializers.ValidationError("Invalid route membership.")
        if not isinstance(data.get("id"), str):
            raise serializers.ValidationError("Expected a string point ID.")
        try:
            coordinate_key(data.get("lng"), data.get("lat"))
        except ValueError as exc:
            raise serializers.ValidationError(
                "Invalid geographic coordinates."
            ) from exc
        return super().to_internal_value(data)


class CorridorRequestSerializer(serializers.Serializer):
    points = CorridorPointSerializer(
        many=True, allow_empty=False, max_length=CORRIDOR_MAX_SAMPLES
    )

    def to_internal_value(self, data):
        if not isinstance(data, dict) or set(data) != {"points"}:
            raise serializers.ValidationError(
                {"points": "Supply only the points collection."}
            )
        return super().to_internal_value(data)

    def validate_points(self, points):
        ids = {point["id"] for point in points}
        keys = {coordinate_key(p["lng"], p["lat"]) for p in points}
        if len(ids) != len(points) or len(keys) != len(points):
            raise serializers.ValidationError("Point IDs and locations must be unique.")
        return points
