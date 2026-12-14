import math
from bisect import bisect_left, bisect_right
from itertools import pairwise

from routing.constants import (
    METERS_PER_MILE,
    RISK_SCORES,
    RiskLevel,
)

from .checkpoints import prepare_sections
from .geometry import interpolate_coordinate
from .risk import (
    RiskService,
    combine_risk_levels,
    highest_known_risk,
)


def slice_section_geometry(
    section,
    start_meters,
    end_meters,
):
    coordinates = section["coordinates"]
    cumulative = section["cumulative"]

    scale = section["geometry_distance"] / section["official_distance"]

    start = (start_meters - section["start_distance"]) * scale

    end = (end_meters - section["start_distance"]) * scale

    start = max(0.0, min(start, cumulative[-1]))
    end = max(0.0, min(end, cumulative[-1]))

    start_point = interpolate_coordinate(
        coordinates,
        cumulative,
        start,
    )

    end_point = interpolate_coordinate(
        coordinates,
        cumulative,
        end,
    )

    first_index = bisect_right(
        cumulative,
        start,
    )

    last_index = bisect_left(
        cumulative,
        end,
    )

    points = [
        start_point,
        *coordinates[first_index:last_index],
        end_point,
    ]

    result = []

    for point in points:
        if not result or result[-1] != point:
            result.append(point)

    if len(result) < 2:
        raise ValueError("Risk segment geometry has zero length.")

    return result


def build_segment_geometry(
    sections,
    start_meters,
    end_meters,
):
    lines = []

    for section in sections:
        start = max(
            start_meters,
            section["start_distance"],
        )

        end = min(
            end_meters,
            section["end_distance"],
        )

        if end <= start:
            continue

        lines.append(
            slice_section_geometry(
                section,
                start,
                end,
            )
        )

    if not lines:
        raise ValueError("Unable to generate risk segment geometry.")

    return {
        "type": "MultiLineString",
        "coordinates": lines,
    }


class RouteRiskService:
    @classmethod
    def assess_route(cls, route, load_weight_lb, *, prepared=None):
        checkpoints = route["checkpoints"]

        if len(checkpoints) < 2:
            raise ValueError("At least two checkpoints are required.")

        sections, total_distance = (
            prepared if prepared is not None else prepare_sections(route)
        )

        if not math.isclose(
            checkpoints[0]["distance_meters"],
            0,
            rel_tol=0,
            abs_tol=1e-6,
        ):
            raise ValueError("The origin checkpoint is missing.")

        if not math.isclose(
            checkpoints[-1]["distance_meters"],
            total_distance,
            rel_tol=0,
            abs_tol=1e-6,
        ):
            raise ValueError("The destination checkpoint is missing.")

        risk_meters = {level.value: 0.0 for level in RiskLevel}

        checkpoint_counts = {level.value: 0 for level in RiskLevel}

        segments = []
        weighted_risk = 0.0

        # 1. Assess every checkpoint.
        for checkpoint in checkpoints:
            risk = RiskService.calculate_checkpoint_risk(
                checkpoint.get("weather"),
                load_weight_lb,
            )

            checkpoint["risk"] = risk

            checkpoint_counts[risk["level"]] += 1

        # 2. Assess every checkpoint-to-checkpoint segment.
        for index, (start, end) in enumerate(pairwise(checkpoints)):
            start_distance = start["distance_meters"]
            end_distance = end["distance_meters"]

            distance = end_distance - start_distance

            if not math.isfinite(distance) or distance <= 0:
                raise ValueError("Invalid checkpoint segment distance.")

            level = combine_risk_levels(
                [
                    RiskLevel(start["risk"]["level"]),
                    RiskLevel(end["risk"]["level"]),
                ]
            )

            score = RISK_SCORES[level]

            risk_meters[level.value] += distance

            if score is not None:
                weighted_risk += score * distance

            geometry = build_segment_geometry(
                sections,
                start_distance,
                end_distance,
            )

            segments.append(
                {
                    "id": f"{route['id']}-segment-{index}",
                    "route_id": route["id"],
                    "start_checkpoint_id": start["id"],
                    "end_checkpoint_id": end["id"],
                    "start_distance_meters": start_distance,
                    "end_distance_meters": end_distance,
                    "distance_meters": distance,
                    "distance_miles": (distance / METERS_PER_MILE),
                    "risk_level": level.value,
                    "risk_score": score,
                    "geometry": geometry,
                }
            )

        # 3. Validate mileage coverage.
        classified_distance = sum(risk_meters.values())

        if not math.isclose(
            classified_distance,
            total_distance,
            rel_tol=1e-9,
            abs_tol=1e-6,
        ):
            raise ValueError("Risk mileage does not match route mileage.")

        # 4. Calculate route-level risk.
        assessment_complete = all(
            checkpoint["risk"]["data_complete"] for checkpoint in checkpoints
        )

        levels = [RiskLevel(checkpoint["risk"]["level"]) for checkpoint in checkpoints]

        max_risk = combine_risk_levels(levels)

        max_known_risk = highest_known_risk(
            [RiskLevel(checkpoint["risk"]["known_max"]) for checkpoint in checkpoints]
        )

        average_risk = weighted_risk / total_distance if assessment_complete else None

        distance_by_risk = {
            level: meters / METERS_PER_MILE for level, meters in risk_meters.items()
        }

        risk_distribution = {
            level: meters / total_distance * 100
            for level, meters in risk_meters.items()
        }

        summary = {
            "max_risk": max_risk.value,
            "max_known_risk": max_known_risk.value,
            "average_risk": average_risk,
            "assessment_complete": assessment_complete,
            "has_no_travel": (RiskLevel.NO_TRAVEL in levels),
            "has_unknown": (RiskLevel.UNKNOWN in levels),
            "distance_meters_by_risk": risk_meters,
            "distance_miles_by_risk": distance_by_risk,
            "risk_distribution": risk_distribution,
            "checkpoint_counts": checkpoint_counts,
        }

        # Flat mileage fields simplify Phase 6 ranking.
        for level in RiskLevel:
            summary[f"{level.value.lower()}_miles"] = distance_by_risk[level.value]

        route["risk_summary"] = summary
        route["risk_segments"] = segments

        return route

    @classmethod
    def assess_routes(cls, routes, load_weight_lb, *, prepared=None):
        warnings = []

        for index, route in enumerate(routes):
            cls.assess_route(
                route,
                load_weight_lb,
                prepared=prepared[index] if prepared is not None else None,
            )

            summary = route["risk_summary"]

            if summary["has_no_travel"]:
                warnings.append(f"{route['name']} contains No Travel conditions.")

            if not summary["assessment_complete"]:
                warnings.append(
                    f"{route['name']} has an incomplete weather risk assessment."
                )

        return warnings
