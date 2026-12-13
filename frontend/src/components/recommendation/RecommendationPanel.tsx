import { ArrowRight, Compass, TriangleAlert } from "lucide-react";
import type {
  DecidingCriterion,
  TripRecommendation,
} from "../../types/recommendation.types";
import type { TruckRoute } from "../../types/route.types";
import { formatDuration } from "../../utils/formatters";
import { metric, recommendedRoute } from "../../utils/routePresentation";
import RiskBadge from "../risk/RiskBadge";
import RecommendationTradeoffs from "./RecommendationTradeoffs";

const criteria: Record<DecidingCriterion, string> = {
  severe_miles: "Fewest Severe miles",
  high_miles: "Fewest High miles",
  average_risk: "Lowest average risk",
  duration_seconds: "Shortest travel time",
  only_eligible_route: "Only eligible route",
  tie_breaker: "Equal ranking metrics",
};
interface Props {
  recommendation?: TripRecommendation;
  routes: TruckRoute[];
  onRouteSelect: (id: string) => void;
}
export default function RecommendationPanel({
  recommendation,
  routes,
  onRouteSelect,
}: Props) {
  const preferred = recommendedRoute(routes, recommendation);
  if (!preferred || !recommendation) {
    const none = recommendation?.status === "NO_ELIGIBLE_ROUTE";
    return (
      <section className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        <h2 className="flex items-center gap-2 font-semibold">
          <TriangleAlert size={16} aria-hidden />
          {none ? "No eligible route" : "Recommendation unavailable"}
        </h2>
        {recommendation?.explanation && <p>{recommendation.explanation}</p>}
        <p>Inspect the routes below or change your trip and analyze again.</p>
      </section>
    );
  }
  const criterion = recommendation.deciding_criterion;
  return (
    <section className="space-y-2 rounded-xl border border-border bg-app-background p-3 text-sm text-brand-primary">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-secondary">
        <Compass size={15} aria-hidden />
        Recommended route
      </p>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold leading-tight">{preferred.name}</h2>
          {preferred.description && (
            <p className="text-xs text-secondary">{preferred.description}</p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <span className="mb-1 block text-xs text-secondary">Max risk</span>
          <RiskBadge level={preferred.risk_summary?.max_risk} />
        </div>
      </div>
      <p className="font-semibold">
        {formatDuration(preferred.duration_seconds)} &middot;{" "}
        {metric(preferred.distance_miles, " mi")}
      </p>
      <div className="space-y-1 border-t border-border pt-2 text-xs leading-relaxed">
        <p className="font-semibold">
          {criterion
            ? (criteria[criterion] ?? "Criterion unavailable")
            : "Criterion unavailable"}
        </p>
        <p className="text-secondary">
          {recommendation.explanation || "Explanation unavailable."}
        </p>
      </div>
      <RecommendationTradeoffs
        recommendation={recommendation}
        routes={routes}
      />
      <button
        type="button"
        onClick={() => onRouteSelect(preferred.id)}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-3 font-semibold text-white hover:bg-slate-700"
      >
        View recommended route <ArrowRight size={16} aria-hidden />
      </button>
      <p className="text-xs text-secondary">
        Recommendation is based on forecast conditions and the assessment rules,
        not a guarantee of safe travel.
      </p>
    </section>
  );
}
