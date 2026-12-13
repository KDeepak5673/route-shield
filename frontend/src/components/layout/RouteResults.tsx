import type { RouteResponse } from "../../types/route.types";
import type { useRouteSelection } from "../../hooks/useRouteSelection";
import CheckpointTable from "../checkpoints/CheckpointTable";
import { formatDuration, formatDateTime } from "../../utils/formatters";
import RiskSummary from "../risk/RiskSummary";
import RecommendationPanel from "../recommendation/RecommendationPanel";
import RouteComparison from "../recommendation/RouteComparison";
import RouteRecommendationStatus from "../recommendation/RouteRecommendationStatus";

interface Props {
  result: RouteResponse;
  selection: ReturnType<typeof useRouteSelection>;
  showMap: () => void;
}
export default function RouteResults({ result, selection, showMap }: Props) {
  const { selectedRoute, selectedRouteId, selectedCheckpoint } = selection;
  function inspectCheckpoint(routeId: string, checkpointId: string) {
    selection.selectCheckpoint(routeId, checkpointId);
    document.getElementById("map-workspace")?.focus({ preventScroll: true });
    showMap();
  }
  function selectRoute(routeId: string) {
    selection.selectRoute(routeId);
    showMap();
  }
  return (
    <section className="min-w-0 space-y-3 border-t border-border pt-4">
      {result.recommendation && (
        <RecommendationPanel
          recommendation={result.recommendation}
          routes={result.routes}
          onRouteSelect={selectRoute}
        />
      )}

      {result.recommendation && (
        <details className="rounded-lg border border-slate-200 p-3">
          <summary className="cursor-pointer font-semibold text-slate-800">
            Compare all routes
          </summary>

          <div className="mt-3">
            <RouteComparison
              routes={result.routes}
              recommendation={result.recommendation}
              selectedRouteId={selectedRouteId}
              onRouteSelect={selectRoute}
            />
          </div>
        </details>
      )}

      <h2 className="font-semibold">{result.route_count} available routes</h2>

      {result.warnings.map((warning) => (
        <p
          key={warning}
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800"
        >
          {warning}
        </p>
      ))}

      {result.routes.map((route) => (
        <button
          type="button"
          key={route.id}
          aria-pressed={selectedRouteId === route.id}
          onClick={() => selectRoute(route.id)}
          className={`w-full rounded-xl border p-4 text-left transition-colors ${
            selectedRouteId === route.id
              ? "border-teal-600 bg-teal-50 ring-1 ring-teal-500"
              : route.recommendation?.is_recommended
                ? "border-teal-300 bg-white"
                : "border-slate-200 bg-white"
          }`}
        >
          <h3 className="font-semibold">{route.name}</h3>

          <p className="text-sm text-slate-500">{route.description}</p>
          <RouteRecommendationStatus recommendation={route.recommendation} />

          <p className="mt-2 text-sm">
            {route.distance_miles.toLocaleString()} mi
            {" \u00b7 "}
            {formatDuration(route.duration_seconds)}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Arrival: {formatDateTime(route.arrival_time)}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-md bg-slate-100 p-2">
              <p className="text-xs text-slate-500">Checkpoints</p>

              <p className="font-semibold">{route.checkpoint_count}</p>
            </div>

            <div className="rounded-md bg-slate-100 p-2">
              <p className="text-xs text-slate-500">Sampling interval</p>

              <p className="font-semibold">
                {route.checkpoint_interval_miles} mi
              </p>
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-500">
            ETA method:{" "}
            {route.eta_method === "maneuver_based"
              ? "Maneuver-based"
              : route.eta_method === "mixed"
                ? "Mixed section estimates"
                : "Section-based"}
          </p>

          {route.weather_coverage && (
            <div className="mt-3 space-y-2 border-t pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Weather coverage</span>

                <span className="text-xs font-semibold">
                  {route.weather_coverage.coverage_percent}%
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-teal-600"
                  style={{
                    width: `${route.weather_coverage.coverage_percent}%`,
                  }}
                />
              </div>

              <p className="text-xs text-slate-500">
                {route.weather_coverage.available_checkpoints}
                {" / "}
                {route.weather_coverage.total_checkpoints}
                {" checkpoints with complete weather"}
              </p>

              {!route.weather_complete && (
                <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-800">
                  Incomplete forecast coverage
                </p>
              )}
            </div>
          )}

          {route.risk_summary && <RiskSummary summary={route.risk_summary} />}

          {route.critical_violation && (
            <p className="mt-2 text-sm font-semibold text-red-700">
              Critical routing restriction
            </p>
          )}
        </button>
      ))}

      {selectedRoute && (
        <section className="space-y-3 border-t pt-4">
          <details>
            <summary className="cursor-pointer font-semibold">
              Checkpoint details ({selectedRoute.checkpoint_count})
            </summary>

            <CheckpointTable
              route={selectedRoute}
              selectedCheckpointId={selectedCheckpoint?.id}
              onInspect={inspectCheckpoint}
            />
          </details>
        </section>
      )}

      {result?.risk_analyzed && (
        <p className="text-xs text-slate-500">
          Weather risk assessed using forecast conditions at each checkpoint's
          estimated arrival time and the selected cargo weight.
        </p>
      )}
      {result?.routes.some((route) => route.risk_summary?.has_no_travel) && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
        >
          One or more routes contain No Travel conditions. Review the route risk
          details before making a travel decision.
        </div>
      )}
    </section>
  );
}
