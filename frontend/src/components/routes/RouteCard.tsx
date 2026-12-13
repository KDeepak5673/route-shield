import { useId } from "react";
import { ChevronDown, CheckCircle2, Circle } from "lucide-react";
import type { TruckRoute } from "../../types/route.types";
import type { TripRecommendation } from "../../types/recommendation.types";
import { formatDuration } from "../../utils/formatters";
import { metric } from "../../utils/routePresentation";
import RouteRecommendationStatus from "../recommendation/RouteRecommendationStatus";
import RiskBadge from "../risk/RiskBadge";
import RiskDistributionBar from "../risk/RiskDistributionBar";
import RouteDetails from "./RouteDetails";

interface Props {
  route: TruckRoute;
  trip?: TripRecommendation;
  recommended: boolean;
  selected: boolean;
  expanded: boolean;
  onSelect: (id: string) => void;
  onToggle: () => void;
}
export default function RouteCard({
  route,
  trip,
  recommended,
  selected,
  expanded,
  onSelect,
  onToggle,
}: Props) {
  const id = useId();
  const risk = route.risk_summary;
  const meta = route.recommendation;
  const Icon = selected ? CheckCircle2 : Circle;
  const warnings = [
    route.critical_violation && "Critical routing restriction",
    (risk?.has_no_travel ||
      risk?.max_risk === "NO_TRAVEL" ||
      meta?.reasons?.some((reason) => reason.code === "NO_TRAVEL")) &&
      "No Travel conditions",
    risk?.has_unknown && "Unknown weather risk",
  ].filter(Boolean);
  return (
    <article
      aria-label={route.name}
      className={
        "min-w-0 rounded-xl border bg-surface shadow-sm transition-colors " +
        (selected
          ? "border-brand-hover ring-1 ring-brand-hover"
          : "border-border hover:border-slate-400")
      }
    >
      <div className="relative space-y-1.5 px-3 pt-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-brand-primary">
              <button
                type="button"
                aria-pressed={selected}
                aria-label={"Select " + route.name}
                onClick={() => onSelect(route.id)}
                className="flex items-center gap-1.5 rounded text-left after:absolute after:inset-0 after:rounded-t-xl"
              >
                <Icon
                  aria-hidden
                  size={16}
                  className={
                    selected
                      ? "shrink-0 text-brand-hover"
                      : "shrink-0 text-muted"
                  }
                />
                {route.name}
              </button>
              {meta?.eligible && meta.rank != null && (
                <span className="text-xs font-medium text-secondary">
                  Rank #{meta.rank}
                </span>
              )}
            </h3>
            {route.description && (
              <p className="text-xs text-secondary">{route.description}</p>
            )}
          </div>
          <div className="shrink-0 text-right text-sm font-semibold">
            {formatDuration(route.duration_seconds)}
            <p className="text-xs font-normal text-secondary">
              {metric(route.distance_miles, " mi")}
            </p>
          </div>
        </div>
        <RouteRecommendationStatus
          route={route}
          trip={trip}
          recommended={recommended}
        />
        {warnings.length > 0 && (
          <p className="rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-950">
            {warnings.join(" · ")}
          </p>
        )}
        <dl className="flex flex-wrap items-start justify-between gap-1 text-xs text-secondary [&_dd]:font-semibold [&_dd]:text-ink">
          <div>
            <dt>Max risk</dt>
            <dd>
              <span className="[&>span]:py-0">
                <RiskBadge level={risk?.max_risk} />
              </span>
            </dd>
          </div>
          <div>
            <dt>Average</dt>
            <dd>{metric(risk?.average_risk, " / 4")}</dd>
          </div>
          <div>
            <dt>Severe</dt>
            <dd>{metric(risk?.severe_miles, " mi")}</dd>
          </div>
          <div>
            <dt>High</dt>
            <dd>{metric(risk?.high_miles, " mi")}</dd>
          </div>
        </dl>
        <RiskDistributionBar summary={risk} />
      </div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        aria-label={
          (expanded ? "Hide" : "View") + " route details for " + route.name
        }
        className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-xs font-semibold text-brand-hover hover:bg-slate-50 focus-visible:outline-offset-[-3px]"
        onClick={onToggle}
      >
        {expanded ? "Hide route details" : "View route details"}
        <ChevronDown
          size={16}
          aria-hidden
          className={expanded ? "rotate-180" : ""}
        />
      </button>
      <div id={id} hidden={!expanded} className="overflow-hidden rounded-b-xl">
        {expanded && <RouteDetails route={route} />}
      </div>
    </article>
  );
}
