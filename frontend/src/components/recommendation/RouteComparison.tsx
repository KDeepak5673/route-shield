import type { TruckRoute } from "../../types/route.types";

import { metric } from "../../utils/routePresentation";

import RiskBadge from "../risk/RiskBadge";

import { formatDuration } from "../../utils/formatters";

interface Props {
  routes: TruckRoute[];
  recommendedId?: string;
  selectedRouteId: string | null;
  onRouteSelect: (id: string) => void;
}

export default function RouteComparison({
  routes,
  recommendedId,
  selectedRouteId,
  onRouteSelect,
}: Props) {
  if (routes.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3">
      <h2 className="font-semibold text-slate-900">Compare routes</h2>

      <p className="text-xs text-slate-500">
        Ranked by Severe miles, High miles, average risk and travel time.
      </p>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-[560px] w-full text-left text-xs">
          <thead className="bg-slate-100">
            <tr>
              <th className="p-3">Metric</th>

              {routes.map((route) => (
                <th
                  key={route.id}
                  className={`p-3 ${
                    route.id === selectedRouteId ? "bg-teal-50" : ""
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={route.id === selectedRouteId}
                    onClick={() => {
                      onRouteSelect(route.id);
                    }}
                    className="font-semibold text-teal-800 underline"
                  >
                    {route.name}
                  </button>

                  {route.id === recommendedId && (
                    <span className="mt-1 block text-brand-primary">
                      Recommended
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {[
              {
                label: "Rank",
                render: (route: TruckRoute) =>
                  route.recommendation?.eligible === false
                    ? "Excluded"
                    : route.recommendation?.rank != null
                      ? "#" + route.recommendation.rank
                      : "N/A",
              },
              {
                label: "Severe miles",
                render: (route: TruckRoute) =>
                  metric(route.risk_summary?.severe_miles, " mi"),
              },
              {
                label: "High miles",
                render: (route: TruckRoute) =>
                  metric(route.risk_summary?.high_miles, " mi"),
              },
              {
                label: "Average risk",
                render: (route: TruckRoute) =>
                  metric(route.risk_summary?.average_risk),
              },
              {
                label: "Travel time",
                render: (route: TruckRoute) =>
                  formatDuration(route.duration_seconds),
              },
              {
                label: "Distance",
                render: (route: TruckRoute) =>
                  metric(route.distance_miles, " mi"),
              },
              {
                label: "Maximum risk",
                render: (route: TruckRoute) => (
                  <RiskBadge level={route.risk_summary?.max_risk} />
                ),
              },
              {
                label: "No Travel miles",
                render: (route: TruckRoute) =>
                  metric(route.risk_summary?.no_travel_miles, " mi"),
              },
              {
                label: "Weather coverage",
                render: (route: TruckRoute) =>
                  metric(route.weather_coverage?.coverage_percent, "%"),
              },
            ].map(({ label, render }) => (
              <tr key={label} className="border-t border-slate-200">
                <th scope="row" className="p-3 font-medium text-slate-600">
                  {label}
                </th>

                {routes.map((route) => (
                  <td
                    key={route.id}
                    className={`p-3 ${
                      route.id === selectedRouteId ? "bg-teal-50" : ""
                    }`}
                  >
                    {render(route)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
