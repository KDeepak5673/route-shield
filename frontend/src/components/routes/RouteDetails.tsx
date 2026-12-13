import type { TruckRoute } from "../../types/route.types";
import { formatDateTime, formatDuration } from "../../utils/formatters";
import { metric } from "../../utils/routePresentation";
import RiskSummary from "../risk/RiskSummary";
import RouteExclusionNotice from "./RouteExclusionNotice";

const etaLabels = {
  maneuver_based: "Maneuver-based",
  section_linear: "Section-based",
  mixed: "Mixed section estimates",
};

export default function RouteDetails({ route }: { route: TruckRoute }) {
  const coverage = route.weather_coverage;
  const recommendation = route.recommendation;
  const rows = [
    ["Departure", formatDateTime(route.departure_time)],
    ["Arrival", formatDateTime(route.arrival_time)],
    [
      "Travel",
      metric(route.distance_miles, " mi") +
        " · " +
        formatDuration(route.duration_seconds),
    ],
    [
      "Checkpoints",
      metric(route.checkpoint_count) +
        " · " +
        metric(route.checkpoint_interval_miles, " mi interval"),
    ],
    ["ETA method", etaLabels[route.eta_method] ?? "N/A"],
    ["Weather coverage", metric(coverage?.coverage_percent, "%")],
    ["Average risk", metric(route.risk_summary?.average_risk, " / 4")],
  ];
  return (
    <div className="space-y-3 border-t border-border bg-app-background p-3 text-xs leading-relaxed text-secondary">
      <RouteExclusionNotice route={route} />
      {recommendation?.explanation && recommendation.eligible !== false && (
        <p>{recommendation.explanation}</p>
      )}
      <dl className="space-y-1">
        {rows.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-2">
            <dt>{name}</dt>
            <dd className="text-right font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-1">
        <p>
          Available {metric(coverage?.available_checkpoints)} &middot; Partial{" "}
          {metric(coverage?.partial_checkpoints)} &middot; Unavailable{" "}
          {metric(coverage?.unavailable_checkpoints)}
        </p>
        {route.weather_complete === false && (
          <p className="font-medium text-amber-900">
            Incomplete forecast coverage
          </p>
        )}
      </div>
      <RiskSummary summary={route.risk_summary} />
      {(route.critical_violation || route.notices?.length > 0) && (
        <section className="space-y-1 border-t border-border pt-2">
          <h4 className="font-semibold text-ink">Routing notices</h4>
          {route.critical_violation && (
            <p className="font-semibold text-red-900">
              Critical routing restriction
            </p>
          )}
          {route.notices?.map((notice, i) => (
            <p key={i}>
              {[notice.severity, notice.title, notice.code]
                .filter(Boolean)
                .join(" · ") || "N/A"}
            </p>
          ))}
        </section>
      )}
    </div>
  );
}
