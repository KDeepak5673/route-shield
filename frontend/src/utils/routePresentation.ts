import type {
  DecidingCriterion,
  TripRecommendation,
} from "../types/recommendation.types";
import type { TruckRoute } from "../types/route.types";

// Preserve provider order for routes without a rank, including exclusions.
export function orderedRoutes(
  routes: TruckRoute[],
  recommendation?: TripRecommendation,
) {
  const remaining = new Map(routes.map((route) => [route.id, route]));
  const ordered: TruckRoute[] = [];
  for (const id of recommendation?.ranked_route_ids ?? []) {
    const route = remaining.get(id);
    if (!route || route.recommendation?.eligible === false) continue;
    ordered.push(route);
    remaining.delete(id);
  }
  return [...ordered, ...remaining.values()];
}

export function recommendedRoute(
  routes: TruckRoute[],
  recommendation?: TripRecommendation,
) {
  if (recommendation?.status !== "RECOMMENDED") return undefined;
  return routes.find(
    (route) =>
      route.id === recommendation.recommended_route_id &&
      route.recommendation?.eligible !== false,
  );
}

// Preserve direction and distinguish very small magnitudes from zero.
export function metric(
  value: number | null | undefined,
  unit = "",
  digits = 2,
) {
  if (value == null || !Number.isFinite(value)) return "N/A";
  const smallest = 10 ** -digits;
  const amount =
    value > 0 && value < smallest
      ? "<" + smallest
      : value.toLocaleString("en-US", { maximumFractionDigits: digits });
  return amount + unit;
}

export const criteria: Record<DecidingCriterion, string> = {
  severe_miles: "Fewest Severe miles",
  high_miles: "Fewest High miles",
  average_risk: "Lowest average risk",
  duration_seconds: "Shortest travel time",
  only_eligible_route: "Only eligible route",
  tie_breaker: "Equal ranking metrics",
};
export const etaLabels = {
  maneuver_based: "Maneuver-based",
  section_linear: "Section-based",
  mixed: "Mixed section estimates",
};
