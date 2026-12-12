import math

from bisect import bisect_right
from datetime import datetime, timedelta, timezone


def parse_timestamp(value):

    timestamp = datetime.fromisoformat(
        value.replace("Z", "+00:00")
    )

    if timestamp.tzinfo is None:
        raise ValueError(
            "Section timestamp must include a timezone."
        )

    return timestamp.astimezone(timezone.utc)


def linear_profile(total_distance, duration):

    return {
        "distances": [0.0, total_distance],
        "times": [0.0, duration],
        "method": "section_linear",
    }


def build_time_profile(
    cumulative,
    actions,
    duration,
):

    total_distance = cumulative[-1]

    if (
        total_distance <= 0
        or not math.isfinite(duration)
        or duration < 0
    ):
        raise ValueError(
            "Invalid section distance or duration."
        )

    fallback = linear_profile(
        total_distance,
        duration,
    )

    if not actions:
        return fallback

    # Preserve the provider's original action order.
    parsed = []

    try:

        for action in actions:

            offset = action["offset"]
            seconds = float(action["duration"])

            if (
                not isinstance(offset, int)
                or isinstance(offset, bool)
                or offset < 0
                or offset >= len(cumulative)
                or not math.isfinite(seconds)
                or seconds < 0
            ):
                return fallback

            parsed.append((offset, seconds))

    except (KeyError, TypeError, ValueError):
        return fallback

    if not parsed or parsed[0][0] != 0:
        return fallback

    # Reject incorrectly ordered offsets.
    for index in range(1, len(parsed)):

        if parsed[index][0] < parsed[index - 1][0]:
            return fallback

    profile_distances = [0.0]
    profile_times = [0.0]

    elapsed = 0.0

    for index, (offset, seconds) in enumerate(parsed):

        if index + 1 < len(parsed):
            next_offset = parsed[index + 1][0]
        else:
            next_offset = len(cumulative) - 1

        start_distance = cumulative[offset]
        end_distance = cumulative[next_offset]

        span_distance = (
            end_distance - start_distance
        )

        # Repeated offsets with no duration are harmless.
        # Stationary time requires a richer timeline model.
        if span_distance <= 0:

            if seconds > 0:
                return fallback

            continue

        elapsed += seconds

        profile_distances.append(end_distance)
        profile_times.append(elapsed)

    if (
        elapsed <= 0
        or profile_distances[-1] != total_distance
    ):
        return fallback

    # Reconcile maneuver durations with the section's
    # official departure-to-arrival travel time.
    scale = duration / elapsed

    profile_times = [
        seconds * scale
        for seconds in profile_times
    ]

    profile_times[-1] = duration

    return {
        "distances": profile_distances,
        "times": profile_times,
        "method": "maneuver_based",
    }


def estimate_elapsed_seconds(
    target_distance,
    profile,
):

    distances = profile["distances"]
    times = profile["times"]

    if target_distance <= 0:
        return 0.0

    if target_distance >= distances[-1]:
        return times[-1]

    index = bisect_right(
        distances,
        target_distance,
    ) - 1

    start_distance = distances[index]
    end_distance = distances[index + 1]

    fraction = (
        target_distance - start_distance
    ) / (
        end_distance - start_distance
    )

    return (
        times[index]
        + fraction
        * (times[index + 1] - times[index])
    )


def estimate_arrival(
    departure,
    target_distance,
    profile,
):

    elapsed = estimate_elapsed_seconds(
        target_distance,
        profile,
    )

    return departure + timedelta(
        seconds=elapsed
    )