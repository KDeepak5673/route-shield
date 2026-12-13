from routing.constants import (
    RECOMMENDATION_CRITERIA,
    RECOMMENDATION_CRITERION_LABELS,
    RiskLevel,
)

from .weather_units import safe_number


def valid_duration(route):
    duration = safe_number(route.get("duration_seconds"))

    if duration is None or duration <= 0:
        return None

    return duration


def get_ranking_metrics(route):
    summary = route.get("risk_summary")

    if not isinstance(summary, dict):
        return None

    severe = safe_number(summary.get("severe_miles"))

    high = safe_number(summary.get("high_miles"))

    average = safe_number(summary.get("average_risk"))

    duration = valid_duration(route)

    if severe is None or high is None or average is None or duration is None:
        return None

    if severe < 0 or high < 0 or not 0 <= average <= 4:
        return None

    return {
        "severe_miles": severe,
        "high_miles": high,
        "average_risk": average,
        "duration_seconds": duration,
    }


def evaluate_eligibility(route):
    reasons = []

    if route.get("critical_violation") is not False:
        reasons.append(
            {
                "code": "ROUTING_RESTRICTION",
                "message": (
                    "Critical routing restriction detected "
                    "or routing restriction status unavailable."
                ),
            }
        )

    summary = route.get("risk_summary")

    if not isinstance(summary, dict):
        reasons.append(
            {
                "code": "MISSING_RISK_ASSESSMENT",
                "message": "Route risk assessment is unavailable.",
            }
        )

        return {
            "eligible": False,
            "reasons": reasons,
        }

    no_travel_miles = safe_number(summary.get("no_travel_miles"))

    unknown_miles = safe_number(summary.get("unknown_miles"))

    max_risk = summary.get("max_risk")

    if (
        summary.get("has_no_travel") is True
        or max_risk == RiskLevel.NO_TRAVEL
        or (no_travel_miles is not None and no_travel_miles > 0)
    ):
        reasons.append(
            {
                "code": "NO_TRAVEL",
                "message": ("The route contains No Travel weather conditions."),
            }
        )

    if (
        summary.get("has_unknown") is True
        or max_risk == RiskLevel.UNKNOWN
        or (unknown_miles is not None and unknown_miles > 0)
    ):
        reasons.append(
            {
                "code": "UNKNOWN_RISK",
                "message": ("Some route segments have unknown weather risk."),
            }
        )

    if summary.get("assessment_complete") is not True:
        reasons.append(
            {
                "code": "INCOMPLETE_ASSESSMENT",
                "message": ("Weather risk could not be fully assessed."),
            }
        )

    if (
        get_ranking_metrics(route) is None
        or summary.get("has_no_travel") is not False
        and summary.get("has_no_travel") is not True
        or summary.get("has_unknown") is not False
        and summary.get("has_unknown") is not True
        or no_travel_miles is None
        or unknown_miles is None
        or no_travel_miles < 0
        or unknown_miles < 0
        or max_risk
        not in (
            RiskLevel.LOW,
            RiskLevel.MODERATE,
            RiskLevel.HIGH,
            RiskLevel.SEVERE,
            RiskLevel.NO_TRAVEL,
            RiskLevel.UNKNOWN,
        )
    ):
        reasons.append(
            {
                "code": "INVALID_METRICS",
                "message": ("Required recommendation metrics are missing or invalid."),
            }
        )

    return {
        "eligible": not reasons,
        "reasons": reasons,
    }


def ranking_key(route):
    metrics = get_ranking_metrics(route)

    if metrics is None:
        raise ValueError("Cannot rank a route with invalid metrics.")

    return (
        *(metrics[field] for field in RECOMMENDATION_CRITERIA),
        route["id"],
    )


def find_deciding_criterion(winner, other):
    winner_metrics = get_ranking_metrics(winner)
    other_metrics = get_ranking_metrics(other)

    for field in RECOMMENDATION_CRITERIA:
        if winner_metrics[field] != other_metrics[field]:
            return field

    return "tie_breaker"


def format_metric(field, value):
    if field in ("severe_miles", "high_miles"):
        return f"{value:.2f} mi"

    if field == "average_risk":
        return f"{value:.3f} / 4"

    if field == "duration_seconds":
        return f"{value / 60:.1f} min"

    return str(value)


def explain_preference(winner, other):
    criterion = find_deciding_criterion(
        winner,
        other,
    )

    if criterion == "tie_breaker":
        return (
            "All four ranking metrics are equal. "
            "A deterministic route ID tie-break "
            "was applied."
        )

    winner_metrics = get_ranking_metrics(winner)
    other_metrics = get_ranking_metrics(other)

    winner_value = format_metric(
        criterion,
        winner_metrics[criterion],
    )

    other_value = format_metric(
        criterion,
        other_metrics[criterion],
    )

    label = RECOMMENDATION_CRITERION_LABELS[criterion]

    return (
        f"{winner['name']} is preferred over "
        f"{other['name']} based on {label.lower()} "
        f"({winner_value} versus {other_value})."
    )


def find_fastest_route(routes):
    candidates = [route for route in routes if valid_duration(route) is not None]

    return min(
        candidates,
        key=lambda route: (
            route["duration_seconds"],
            route["id"],
        ),
        default=None,
    )


class RecommendationService:
    @classmethod
    def recommend(cls, routes):
        eligible_routes = []
        excluded_routes = []

        # 1. Evaluate eligibility.
        for route in routes:
            eligibility = evaluate_eligibility(route)

            route["recommendation"] = {
                **eligibility,
                "rank": None,
                "is_recommended": False,
                "is_fastest": False,
                "is_fastest_eligible": False,
                "deciding_criterion": None,
                "explanation": "",
            }

            if eligibility["eligible"]:
                eligible_routes.append(route)

            else:
                excluded_routes.append(route)

                route["recommendation"]["explanation"] = " ".join(
                    reason["message"] for reason in eligibility["reasons"]
                )

        # 2. Rank eligible routes.
        ranked = sorted(
            eligible_routes,
            key=ranking_key,
        )

        for index, route in enumerate(ranked, start=1):
            route["recommendation"]["rank"] = index

        # 3. Identify fastest routes.
        fastest = find_fastest_route(routes)

        fastest_eligible = find_fastest_route(eligible_routes)

        if fastest is not None:
            fastest["recommendation"]["is_fastest"] = True

        if fastest_eligible is not None:
            fastest_eligible["recommendation"]["is_fastest_eligible"] = True

        # 4. Build the top-level response.
        result = {
            "status": "NO_ELIGIBLE_ROUTE",
            "recommended_route_id": None,
            "fastest_route_id": (fastest["id"] if fastest is not None else None),
            "fastest_eligible_route_id": (
                fastest_eligible["id"] if fastest_eligible is not None else None
            ),
            "eligible_route_count": len(ranked),
            "excluded_route_count": len(excluded_routes),
            "ranked_route_ids": [route["id"] for route in ranked],
            "criteria": list(RECOMMENDATION_CRITERIA),
            "deciding_criterion": None,
            "explanation": "",
            "extra_duration_seconds": None,
            "extra_duration_vs_fastest_overall_seconds": None,
            "severe_miles_saved": None,
            "high_miles_saved": None,
            "average_risk_reduction": None,
        }

        # 5. Handle empty and ineligible route sets.
        if not routes:
            result["status"] = "NO_ROUTES"
            result["explanation"] = "No routes were returned by the routing provider."

            return result

        if not ranked:
            result["explanation"] = (
                "None of the available routes meet "
                "the recommendation eligibility requirements."
            )

            return result

        # 6. Recommend the first ranked route.
        winner = ranked[0]

        winner["recommendation"]["is_recommended"] = True

        result["status"] = "RECOMMENDED"
        result["recommended_route_id"] = winner["id"]

        if len(ranked) == 1:
            criterion = "only_eligible_route"

            explanation = f"{winner['name']} is the only eligible route."

        else:
            runner_up = ranked[1]

            criterion = find_deciding_criterion(
                winner,
                runner_up,
            )

            explanation = explain_preference(
                winner,
                runner_up,
            )

        result["deciding_criterion"] = criterion
        result["explanation"] = explanation

        winner["recommendation"]["deciding_criterion"] = criterion

        winner["recommendation"]["explanation"] = explanation

        # 7. Explain lower-ranked alternatives.
        for route in ranked[1:]:
            route["recommendation"]["deciding_criterion"] = find_deciding_criterion(
                winner,
                route,
            )

            route["recommendation"]["explanation"] = explain_preference(
                winner,
                route,
            )

        # 8. Calculate trade-offs against the fastest
        # eligible route.
        winner_metrics = get_ranking_metrics(winner)

        fastest_metrics = get_ranking_metrics(fastest_eligible)

        result["extra_duration_seconds"] = (
            winner_metrics["duration_seconds"] - fastest_metrics["duration_seconds"]
        )

        result["severe_miles_saved"] = (
            fastest_metrics["severe_miles"] - winner_metrics["severe_miles"]
        )

        result["high_miles_saved"] = (
            fastest_metrics["high_miles"] - winner_metrics["high_miles"]
        )

        result["average_risk_reduction"] = (
            fastest_metrics["average_risk"] - winner_metrics["average_risk"]
        )

        if fastest is not None:
            result["extra_duration_vs_fastest_overall_seconds"] = winner_metrics[
                "duration_seconds"
            ] - valid_duration(fastest)

        return result
