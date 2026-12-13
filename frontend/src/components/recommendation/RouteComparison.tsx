import type {
  TruckRoute,
} from "../../types/route.types";

import type {
  TripRecommendation,
} from "../../types/recommendation.types";

import RiskBadge from "../risk/RiskBadge";

import {
  formatDuration,
} from "../../utils/formatters";

interface Props {
  routes: TruckRoute[];
  recommendation: TripRecommendation;
  selectedRouteId: string | null;
  onRouteSelect: (id: string) => void;
}

function formatMiles(value?: number | null) {
  return value === null || value === undefined
    ? "N/A"
    : `${value.toFixed(1)} mi`;
}

export default function RouteComparison({
  routes,
  recommendation,
  selectedRouteId,
  onRouteSelect,
}: Props) {
  const rankedIds = new Set(
    recommendation.ranked_route_ids
  );

  const orderedRoutes = [
    ...recommendation.ranked_route_ids.flatMap((id) => {
      const route = routes.find(
        (item) => item.id === id
      );

      return route ? [route] : [];
    }),

    ...routes.filter(
      (route) => !rankedIds.has(route.id)
    ),
  ];

  if (orderedRoutes.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3">
      <h2 className="font-semibold text-slate-900">
        Compare routes
      </h2>

      <p className="text-xs text-slate-500">
        Ranked by Severe miles, High miles,
        average risk and travel time.
      </p>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-[560px] w-full text-left text-xs">
          <thead className="bg-slate-100">
            <tr>
              <th className="p-3">Metric</th>

              {orderedRoutes.map((route) => (
                <th
                  key={route.id}
                  className={`p-3 ${
                    route.id === selectedRouteId
                      ? "bg-teal-50"
                      : ""
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={
                      route.id === selectedRouteId
                    }
                    onClick={() => {
                      onRouteSelect(route.id);
                    }}
                    className="font-semibold text-teal-800 underline"
                  >
                    {route.name}
                  </button>

                  {route.recommendation?.is_recommended && (
                    <span className="mt-1 block text-teal-700">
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
                  route.recommendation?.rank !== null &&
                  route.recommendation?.rank !== undefined
                    ? `#${route.recommendation.rank}`
                    : "Excluded",
              },
              {
                label: "Severe miles",
                render: (route: TruckRoute) =>
                  formatMiles(
                    route.risk_summary?.severe_miles
                  ),
              },
              {
                label: "High miles",
                render: (route: TruckRoute) =>
                  formatMiles(
                    route.risk_summary?.high_miles
                  ),
              },
              {
                label: "Average risk",
                render: (route: TruckRoute) =>
                  route.risk_summary?.average_risk
                    ?.toFixed(2) ?? "N/A",
              },
              {
                label: "Travel time",
                render: (route: TruckRoute) =>
                  formatDuration(
                    route.duration_seconds
                  ),
              },
              {
                label: "Distance",
                render: (route: TruckRoute) =>
                  formatMiles(route.distance_miles),
              },
              {
                label: "Maximum risk",
                render: (route: TruckRoute) => (
                  <RiskBadge
                    level={
                      route.risk_summary?.max_risk
                      ?? "UNKNOWN"
                    }
                  />
                ),
              },
              {
                label: "No Travel miles",
                render: (route: TruckRoute) =>
                  formatMiles(
                    route.risk_summary?.no_travel_miles
                  ),
              },
              {
                label: "Weather coverage",
                render: (route: TruckRoute) =>
                  route.weather_coverage
                    ? `${route.weather_coverage.coverage_percent}%`
                    : "N/A",
              },
            ].map(({ label, render }) => (
              <tr
                key={label}
                className="border-t border-slate-200"
              >
                <th
                  scope="row"
                  className="p-3 font-medium text-slate-600"
                >
                  {label}
                </th>

                {orderedRoutes.map((route) => (
                  <td
                    key={route.id}
                    className={`p-3 ${
                      route.id === selectedRouteId
                        ? "bg-teal-50"
                        : ""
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