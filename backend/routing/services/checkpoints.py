import math

from bisect import bisect_left

from routing.constants import (
    CHECKPOINT_INTERVALS,
    METERS_PER_MILE,
)

from .geometry import (
    cumulative_distances,
    interpolate_coordinate,
)

from .eta import (
    build_time_profile,
    estimate_arrival,
    parse_timestamp,
)


def prepare_sections(route):

    prepared = []

    route_distance = 0.0
    previous_arrival = None

    for section in route["sections"]:

        coordinates = section["geometry"]["coordinates"]

        official_distance = float(
            section["distance_meters"]
        )

        if (
            not math.isfinite(official_distance)
            or official_distance <= 0
        ):
            raise ValueError(
                "Invalid section distance."
            )

        cumulative = cumulative_distances(
            coordinates
        )

        geometry_distance = cumulative[-1]

        if geometry_distance <= 0:
            raise ValueError(
                "Section geometry has zero length."
            )

        departure = parse_timestamp(
            section["departure_time"]
        )

        arrival = parse_timestamp(
            section["arrival_time"]
        )

        duration = (
            arrival - departure
        ).total_seconds()

        if (
            previous_arrival is not None
            and departure < previous_arrival
        ):
            raise ValueError(
                "Section timestamps are out of order."
            )

        profile = build_time_profile(
            cumulative,
            section.get("actions", []),
            duration,
        )

        prepared.append({
            "id": section["id"],
            "coordinates": coordinates,
            "cumulative": cumulative,
            "geometry_distance": geometry_distance,
            "official_distance": official_distance,
            "start_distance": route_distance,
            "end_distance": (
                route_distance + official_distance
            ),
            "departure": departure,
            "arrival": arrival,
            "profile": profile,
        })

        route_distance += official_distance
        previous_arrival = arrival

    if not prepared:
        raise ValueError(
            "Route contains no usable sections."
        )

    if not math.isclose(
        route_distance,
        float(route["distance_meters"]),
        rel_tol=1e-8,
        abs_tol=0.01,
    ):
        raise ValueError(
            "Route and section distances do not match."
        )

    return prepared, route_distance


def generate_target_distances(
    total_distance,
    interval_miles,
):

    if interval_miles not in CHECKPOINT_INTERVALS:
        raise ValueError(
            "Checkpoint interval must be 10, 25 or 50 miles."
        )

    if (
        not math.isfinite(total_distance)
        or total_distance <= 0
    ):
        raise ValueError("Invalid route distance.")

    interval_meters = (
        interval_miles * METERS_PER_MILE
    )

    count = math.floor(
        total_distance / interval_meters
    )

    targets = [
        index * interval_meters
        for index in range(count + 1)
    ]

    # Include the destination exactly once.
    if (
        len(targets) > 1
        and math.isclose(
            targets[-1],
            total_distance,
            rel_tol=0,
            abs_tol=0.000001,
        )
    ):
        targets[-1] = total_distance

    else:
        targets.append(total_distance)

    return targets


class CheckpointService:

    @classmethod
    def generate(cls, route, interval_miles=25):

        sections, total_distance = prepare_sections(
            route
        )

        targets = generate_target_distances(
            total_distance,
            interval_miles,
        )

        section_ends = [
            section["end_distance"]
            for section in sections
        ]

        checkpoints = []

        for index, target in enumerate(targets):

            section_index = bisect_left(
                section_ends,
                target,
            )

            section_index = min(
                section_index,
                len(sections) - 1,
            )

            section = sections[section_index]

            local_distance = (
                target - section["start_distance"]
            )

            fraction = local_distance / (
                section["official_distance"]
            )

            fraction = max(
                0.0,
                min(1.0, fraction),
            )

            geometry_target = (
                fraction
                * section["geometry_distance"]
            )

            lng, lat = interpolate_coordinate(
                section["coordinates"],
                section["cumulative"],
                geometry_target,
            )

            eta = estimate_arrival(
                section["departure"],
                geometry_target,
                section["profile"],
            )

            if index == 0:
                checkpoint_type = "ORIGIN"

            elif index == len(targets) - 1:
                checkpoint_type = "DESTINATION"
                eta = section["arrival"]

            else:
                checkpoint_type = "CHECKPOINT"

            previous_target = (
                targets[index - 1]
                if index > 0
                else 0.0
            )

            segment_distance = (
                target - previous_target
            )

            checkpoints.append({
                "id": f"{route['id']}-cp-{index}",
                "index": index,
                "type": checkpoint_type,
                "section_id": section["id"],
                "lat": round(lat, 7),
                "lng": round(lng, 7),
                "distance_meters": target,
                "distance_miles": round(
                    target / METERS_PER_MILE,
                    2,
                ),
                "segment_distance_meters": (
                    segment_distance
                ),
                "segment_distance_miles": round(
                    segment_distance / METERS_PER_MILE,
                    2,
                ),
                "eta": eta.isoformat(),
                "eta_method": (
                    section["profile"]["method"]
                ),
            })

        return checkpoints