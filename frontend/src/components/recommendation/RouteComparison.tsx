import type { ReactNode } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import type { TruckRoute } from "../../types/route.types";
import type { TripRecommendation } from "../../types/recommendation.types";
import { etaLabels, metric } from "../../utils/routePresentation";
import { formatDateTime, formatDuration } from "../../utils/formatters";
import { RISK_CONFIG, RISK_LEVELS } from "../../constants/risk.constants";
import RiskBadge from "../risk/RiskBadge";
import RiskDistributionBar from "../risk/RiskDistributionBar";
import RouteExclusionNotice from "../routes/RouteExclusionNotice";
import RouteRecommendationStatus from "./RouteRecommendationStatus";

interface Props {
  routes: TruckRoute[];
  trip?: TripRecommendation;
  recommendedId?: string;
  selectedRouteId: string | null;
  onRouteSelect: (id: string) => void;
}
type Row = [label: string, render: (route: TruckRoute) => ReactNode];

function Duration({ seconds, scale }: { seconds: number; scale: number }) {
  if (!Number.isFinite(seconds) || seconds < 0) return "N/A";
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-2">
      <span className="whitespace-nowrap">
        {seconds > 0 && seconds < 60
          ? metric(seconds, " sec")
          : formatDuration(seconds)}
      </span>
      <span aria-hidden className="h-1.5 rounded-full bg-slate-200">
        <span
          className="block h-full rounded-full bg-slate-600"
          style={{ width: (scale ? (100 * seconds) / scale : 0) + "%" }}
        />
      </span>
    </div>
  );
}

export default function RouteComparison({
  routes,
  trip,
  recommendedId,
  selectedRouteId,
  onRouteSelect,
}: Props) {
  const scale = Math.max(
    0,
    ...routes.map((r) =>
      Number.isFinite(r.duration_seconds) ? r.duration_seconds : 0,
    ),
  );
  const groups: { title: string; rows: Row[] }[] = [
    {
      title: "Ranking metrics",
      rows: [
        ["Severe miles", (r) => metric(r.risk_summary?.severe_miles, " mi")],
        ["High miles", (r) => metric(r.risk_summary?.high_miles, " mi")],
        [
          "Average risk",
          (r) => metric(r.risk_summary?.average_risk, " / 4", 3),
        ],
        [
          "Travel duration",
          (r) => <Duration seconds={r.duration_seconds} scale={scale} />,
        ],
      ],
    },
    {
      title: "Weather assessment",
      rows: [
        ["Maximum risk", (r) => <RiskBadge level={r.risk_summary?.max_risk} />],
        [
          "Highest known",
          (r) => <RiskBadge level={r.risk_summary?.max_known_risk} />,
        ],
        [
          "Risk distribution",
          (r) => <RiskDistributionBar summary={r.risk_summary} />,
        ],
        ...RISK_LEVELS.map((level): Row => [
          RISK_CONFIG[level].label + " distance",
          (r) => metric(r.risk_summary?.distance_miles_by_risk?.[level], " mi"),
        ]),
        [
          "Assessment",
          (r) =>
            r.risk_summary?.assessment_complete == null
              ? "N/A"
              : r.risk_summary.assessment_complete
                ? "Complete"
                : "Incomplete",
        ],
        [
          "Weather coverage",
          (r) => metric(r.weather_coverage?.coverage_percent, "%"),
        ],
        [
          "Available checkpoints",
          (r) => metric(r.weather_coverage?.available_checkpoints),
        ],
        [
          "Partial checkpoints",
          (r) => metric(r.weather_coverage?.partial_checkpoints),
        ],
        [
          "Unavailable checkpoints",
          (r) => metric(r.weather_coverage?.unavailable_checkpoints),
        ],
      ],
    },
    {
      title: "Trip details",
      rows: [
        ["Total distance", (r) => metric(r.distance_miles, " mi")],
        ["Departure", (r) => formatDateTime(r.departure_time)],
        ["Arrival", (r) => formatDateTime(r.arrival_time)],
        ["Checkpoints", (r) => metric(r.checkpoint_count)],
        ["Interval", (r) => metric(r.checkpoint_interval_miles, " mi")],
        ["ETA method", (r) => etaLabels[r.eta_method] ?? "N/A"],
        ["Roads", (r) => r.description || "N/A"],
      ],
    },
    {
      title: "Exclusions and restrictions",
      rows: [
        [
          "Exclusion reasons",
          (r) =>
            r.recommendation?.eligible === false ? (
              <RouteExclusionNotice route={r} />
            ) : r.recommendation?.eligible ? (
              "None"
            ) : (
              "N/A"
            ),
        ],
        [
          "Critical restriction",
          (r) =>
            r.critical_violation == null ? (
              "N/A"
            ) : r.critical_violation ? (
              <strong className="text-red-900">
                Critical routing restriction
              </strong>
            ) : (
              "None"
            ),
        ],
        [
          "Routing notices",
          (r) =>
            r.notices?.length
              ? r.notices.map((n, i) => (
                  <p key={i}>
                    {[n.severity, n.title, n.code]
                      .filter(Boolean)
                      .join(" / ") || "N/A"}
                  </p>
                ))
              : r.notices
                ? "None"
                : "N/A",
        ],
      ],
    },
  ];
  return (
    <table
      className="comparison-table w-full table-fixed border-separate border-spacing-0 text-left text-xs sm:text-sm"
      style={{
        minWidth: "calc(var(--metric) + " + routes.length * 13 + "rem)",
      }}
    >
      <caption className="sr-only">
        Route overview, ranking, weather, trip and restrictions
      </caption>
      <colgroup>
        <col style={{ width: "var(--metric)" }} />
        {routes.map((r) => (
          <col key={r.id} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <th scope="col">Route overview</th>
          {routes.map((r) => {
            const selected = r.id === selectedRouteId;
            const Icon = selected ? CheckCircle2 : Circle;
            return (
              <th key={r.id} scope="col" aria-label={r.name}>
                <button
                  type="button"
                  aria-label={"Select " + r.name}
                  aria-pressed={selected}
                  onFocus={(event) => {
                    // Chrome may leave a partly visible button behind the sticky metric column.
                    if (event.currentTarget.matches(":focus-visible")) {
                      event.currentTarget.scrollIntoView?.({
                        inline: "center",
                        block: "nearest",
                      });
                    }
                  }}
                  onClick={() => onRouteSelect(r.id)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-border bg-surface px-2 py-1 text-left text-brand-primary hover:border-brand-hover aria-pressed:border-brand-hover aria-pressed:bg-teal-50"
                >
                  <Icon
                    size={16}
                    aria-hidden
                    className="shrink-0 text-brand-hover"
                  />
                  <span className="min-w-0">
                    <span className="line-clamp-2">{r.name}</span>
                    <span className="block text-xs font-medium text-brand-hover">
                      {selected ? "Selected" : "Select route"}
                    </span>
                  </span>
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Route status</th>
          {routes.map((r) => (
            <td key={r.id}>
              <div className="space-y-1">
                {r.recommendation?.eligible &&
                  r.recommendation.rank != null && (
                    <strong>Rank #{r.recommendation.rank}</strong>
                  )}
                <RouteRecommendationStatus
                  route={r}
                  trip={trip}
                  recommended={r.id === recommendedId}
                />
                {r.critical_violation && (
                  <p className="font-semibold text-red-900">
                    Critical routing restriction
                  </p>
                )}
                {(r.risk_summary?.has_no_travel ||
                  r.risk_summary?.max_risk === "NO_TRAVEL" ||
                  r.recommendation?.reasons?.some(
                    (reason) => reason.code === "NO_TRAVEL",
                  )) && (
                  <p className="font-semibold text-red-900">
                    No Travel conditions
                  </p>
                )}
                <p className="text-xs text-secondary">
                  {r.name} &middot; {r.description || "N/A"}
                </p>
              </div>
            </td>
          ))}
        </tr>
      </tbody>
      {groups.map((group) => (
        <tbody key={group.title}>
          <tr>
            <th scope="rowgroup" colSpan={routes.length + 1}>
              <span className="sticky left-3">{group.title}</span>
            </th>
          </tr>
          {group.rows.map(([label, render]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {routes.map((r) => (
                <td
                  key={r.id}
                  className={r.id === selectedRouteId ? "bg-teal-50/40" : ""}
                >
                  {render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}
