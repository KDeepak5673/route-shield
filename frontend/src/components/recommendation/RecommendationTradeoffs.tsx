import type { TripRecommendation } from "../../types/recommendation.types";
import type { TruckRoute } from "../../types/route.types";
import { formatDuration } from "../../utils/formatters";
import { metric } from "../../utils/routePresentation";
import RouteExclusionNotice from "../routes/RouteExclusionNotice";

function difference(value: number | null, average = false) {
  if (value == null || !Number.isFinite(value)) return "N/A";
  if (value === 0) return "No change";
  const direction = average
    ? value > 0
      ? "lower"
      : "higher"
    : value > 0
      ? "fewer"
      : "additional";
  return (
    metric(Math.abs(value), average ? "" : " mi", average ? 3 : 2) +
    " " +
    direction
  );
}

function timeDifference(seconds: number | null) {
  if (seconds == null || !Number.isFinite(seconds)) return "N/A";
  if (seconds === 0) return "No additional travel time";
  const magnitude = Math.abs(seconds);
  return (
    (magnitude < 60 ? metric(magnitude, " sec") : formatDuration(magnitude)) +
    (seconds > 0 ? " longer" : " shorter")
  );
}

interface Props {
  recommendation: TripRecommendation;
  routes: TruckRoute[];
}
export default function RecommendationTradeoffs({
  recommendation: r,
  routes,
}: Props) {
  const eligible = routes.find(
    (route) => route.id === r.fastest_eligible_route_id,
  );
  const overall = routes.find((route) => route.id === r.fastest_route_id);
  if (r.status !== "RECOMMENDED") return null;
  return (
    <div className="space-y-2 text-xs text-secondary">
      {!eligible ? (
        <p>Fastest eligible comparison unavailable.</p>
      ) : eligible.id === r.recommended_route_id ? (
        <p className="font-medium">Also the fastest eligible route.</p>
      ) : (
        <div className="rounded-lg border border-border bg-surface p-2.5">
          <p className="mb-1 font-semibold text-ink">
            Compared with {eligible.name} (fastest eligible)
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 [&>dd]:text-right [&>dd]:font-medium">
            <dt>Travel time</dt>
            <dd>{timeDifference(r.extra_duration_seconds)}</dd>
            <dt>Severe exposure</dt>
            <dd>{difference(r.severe_miles_saved)}</dd>
            <dt>High exposure</dt>
            <dd>{difference(r.high_miles_saved)}</dd>
            <dt>Average risk</dt>
            <dd>{difference(r.average_risk_reduction, true)}</dd>
          </dl>
        </div>
      )}
      {overall && overall.id !== eligible?.id && (
        <div className="space-y-1">
          <p>
            <strong>{overall.name}</strong> is fastest overall
            {overall.recommendation?.eligible === false ? " and excluded" : ""}.
            Recommended vs. fastest overall &middot;{" "}
            {timeDifference(r.extra_duration_vs_fastest_overall_seconds)}.
          </p>
          {overall.recommendation?.eligible === false && (
            <details>
              <summary className="cursor-pointer py-1 font-semibold text-red-900">
                Why {overall.name} is excluded
              </summary>
              <RouteExclusionNotice route={overall} />
            </details>
          )}
        </div>
      )}
    </div>
  );
}
