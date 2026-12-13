import {
  ShieldCheck,
  AlertTriangle,
  Clock,
} from "lucide-react";

import type {
  TripRecommendation,
} from "../../types/recommendation.types";

import type {
  TruckRoute,
} from "../../types/route.types";

import RiskBadge from "../risk/RiskBadge";

import {
  formatDuration,
} from "../../utils/formatters";

interface Props {
  recommendation: TripRecommendation;
  routes: TruckRoute[];
  onRouteSelect: (id: string) => void;
}

function formatMileageChange(value: number | null) {
  if (value === null) return "N/A";

  if (Math.abs(value) < 0.000001) {
    return "No change";
  }

  return `${Math.abs(value).toFixed(1)} mi ${
    value > 0 ? "fewer" : "more"
  }`;
}

export default function RecommendationPanel({
  recommendation,
  routes,
  onRouteSelect,
}: Props) {
  const recommended = routes.find(
    (route) =>
      route.id === recommendation.recommended_route_id,
  );

  const fastestEligible = routes.find(
    (route) =>
      route.id === recommendation.fastest_eligible_route_id,
  );

  const fastestOverall = routes.find(
    (route) =>
      route.id === recommendation.fastest_route_id,
  );

  if (
    recommendation.status !== "RECOMMENDED" ||
    !recommended
  ) {
    return (
      <section
        role="alert"
        className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle
            size={20}
            className="shrink-0 text-amber-700"
          />

          <h2 className="font-semibold text-amber-950">
            {recommendation.status === "NO_ROUTES"
              ? "No routes available"
              : "No eligible route"}
          </h2>
        </div>

        <p className="text-sm text-amber-900">
          {recommendation.explanation}
        </p>

        <p className="text-xs text-amber-800">
          Review the available route warnings or try
          a different departure time.
        </p>
      </section>
    );
  }

  const extraTime =
    recommendation.extra_duration_seconds;

  return (
    <section className="space-y-4 rounded-xl border border-teal-200 bg-teal-50 p-4">
      <div className="flex items-start gap-3">
        <ShieldCheck
          size={26}
          className="shrink-0 text-teal-700"
        />

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-teal-700">
            Recommended route
          </p>

          <h2 className="text-xl font-bold text-slate-900">
            {recommended.name}
          </h2>

          <p className="text-xs text-slate-600">
            {recommended.description}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-slate-700">
          {recommended.distance_miles.toLocaleString()} mi
          {" · "}
          {formatDuration(
            recommended.duration_seconds
          )}
        </span>

        {recommended.risk_summary && (
          <RiskBadge
            level={recommended.risk_summary.max_risk}
          />
        )}
      </div>

      <p className="rounded-lg bg-white p-3 text-sm text-slate-700">
        {recommendation.explanation}
      </p>

      {fastestEligible && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-600">
            Compared with fastest eligible route
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-white p-2">
              <p className="text-xs text-slate-500">
                Severe exposure
              </p>

              <p className="text-sm font-semibold">
                {formatMileageChange(
                  recommendation.severe_miles_saved
                )}
              </p>
            </div>

            <div className="rounded-lg bg-white p-2">
              <p className="text-xs text-slate-500">
                High exposure
              </p>

              <p className="text-sm font-semibold">
                {formatMileageChange(
                  recommendation.high_miles_saved
                )}
              </p>
            </div>
          </div>

          {extraTime !== null && (
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Clock size={16} />

              {extraTime === 0
                ? "No additional travel time"
                : `${formatDuration(extraTime)} additional travel time`}
            </div>
          )}
        </div>
      )}

      {fastestOverall &&
        !fastestOverall.recommendation?.eligible && (
          <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
            {fastestOverall.name} is fastest overall
            but is excluded from recommendation.
          </p>
      )}

      <p className="text-xs text-slate-600">
        {recommendation.eligible_route_count}
        {" eligible · "}
        {recommendation.excluded_route_count}
        {" excluded"}
      </p>

      <button
        type="button"
        onClick={() => onRouteSelect(recommended.id)}
        className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
      >
        View recommended route
      </button>

      <p className="text-xs text-slate-500">
        Recommendation is based on forecast conditions
        and the assessment rules, not a guarantee of
        safe travel.
      </p>
    </section>
  );
}