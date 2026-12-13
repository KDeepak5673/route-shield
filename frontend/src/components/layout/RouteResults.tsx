import { useState } from "react";
import { Columns2, TriangleAlert } from "lucide-react";
import type { SuccessfulAnalysis } from "../../hooks/useTripAnalysis";
import type { useRouteSelection } from "../../hooks/useRouteSelection";
import { formatDateTime } from "../../utils/formatters";
import { orderedRoutes, recommendedRoute } from "../../utils/routePresentation";
import CheckpointTable from "../checkpoints/CheckpointTable";
import RouteCard from "../routes/RouteCard";
import RecommendationPanel from "../recommendation/RecommendationPanel";
import RouteComparison from "../recommendation/RouteComparison";

interface Props {
  analysis: SuccessfulAnalysis;
  selection: ReturnType<typeof useRouteSelection>;
  showMap: () => void;
  editTrip: () => void;
  isStale: boolean;
  isPending: boolean;
  failed: boolean;
}
export default function RouteResults({
  analysis,
  selection,
  showMap,
  editTrip,
  isStale,
  isPending,
  failed,
}: Props) {
  const { result, request } = analysis;
  const { selectedRoute, selectedRouteId, selectedCheckpoint } = selection;
  const trip = result.recommendation;
  const routes = orderedRoutes(result.routes, trip);
  const preferred = recommendedRoute(routes, trip);
  // Scope the disclosure to this submission, including when HERE reuses IDs.
  const [details, setDetails] = useState<{
    request: SuccessfulAnalysis["request"];
    id: string;
  } | null>(null);
  const previous = isPending || failed || isStale;
  function selectRoute(id: string) {
    selection.selectRoute(id);
    showMap();
  }
  function inspectCheckpoint(routeId: string, pointId: string) {
    selection.selectCheckpoint(routeId, pointId);
    document.getElementById("map-workspace")?.focus({ preventScroll: true });
    showMap();
  }
  return (
    <section
      aria-label="Route results"
      className="relative min-w-0 [overflow-wrap:anywhere] space-y-3 border-t border-border pt-4"
    >
      <header className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <h2 className="font-semibold tracking-tight text-brand-primary">
            {routes.length
              ? routes.length +
                " available " +
                (routes.length === 1 ? "route" : "routes")
              : "No routes available"}
          </h2>
          {previous && (
            <span className="rounded bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900">
              {isPending ? "Updating" : "Previous analysis"}
            </span>
          )}
        </div>
        {trip && routes.length > 0 && (
          <p className="text-xs text-secondary">
            {trip.eligible_route_count ?? "N/A"} eligible
            {trip.excluded_route_count > 0 &&
              " · " + trip.excluded_route_count + " excluded"}
          </p>
        )}
        {previous && (
          <p className="text-xs text-secondary">
            <span className="block font-medium">
              {request.origin.name} &rarr; {request.destination.name}
            </span>
            Analyzed trip &middot; {formatDateTime(request.departure_time)}{" "}
            &middot; {request.load_weight_lb} lb &middot;{" "}
            {request.checkpoint_interval_miles} mi checkpoints
          </p>
        )}
      </header>
      {routes.length === 0 ? (
        <div className="space-y-2 rounded-xl border border-border bg-app-background p-3 text-sm">
          <p>
            {trip?.explanation ||
              "Try different locations or a different departure time."}
          </p>
          <button
            type="button"
            onClick={editTrip}
            className="min-h-11 font-semibold text-brand-hover underline"
          >
            Return to trip planner
          </button>
        </div>
      ) : (
        <RecommendationPanel
          recommendation={trip}
          routes={routes}
          onRouteSelect={selectRoute}
        />
      )}
      {result.warnings
        .filter((message) => message !== trip?.explanation)
        .map((warning, i) => (
          <p
            key={i}
            className="flex gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-950"
          >
            <TriangleAlert size={15} aria-hidden className="shrink-0" />
            {warning}
          </p>
        ))}
      {routes.length > 0 && (
        <details className="min-w-0 rounded-lg border border-border">
          <summary className="cursor-pointer rounded-lg px-3 py-3 text-sm font-semibold text-brand-primary hover:bg-slate-50">
            <Columns2 size={15} aria-hidden className="mr-1 inline" /> Compare
            all routes
          </summary>
          <div className="p-2 pt-0">
            <RouteComparison
              routes={routes}
              recommendedId={preferred?.id}
              selectedRouteId={selectedRouteId}
              onRouteSelect={selectRoute}
            />
          </div>
        </details>
      )}
      {routes.map((route) => {
        const expanded =
          details?.request === request && details.id === route.id;
        return (
          <RouteCard
            key={route.id}
            route={route}
            trip={trip}
            selected={route.id === selectedRouteId}
            recommended={route === preferred}
            expanded={expanded}
            onSelect={selectRoute}
            onToggle={() =>
              setDetails(expanded ? null : { request, id: route.id })
            }
          />
        );
      })}
      {selectedRoute && (
        <details className="min-w-0 border-t border-border">
          <summary className="cursor-pointer py-3 text-sm font-semibold">
            Checkpoint details ({selectedRoute.checkpoint_count})
          </summary>
          <CheckpointTable
            route={selectedRoute}
            selectedCheckpointId={selectedCheckpoint?.id}
            onInspect={inspectCheckpoint}
          />
        </details>
      )}
      {result.risk_analyzed && routes.length > 0 && (
        <p className="text-xs text-secondary">
          Weather risk uses the submitted cargo weight and the forecast at each
          checkpoint's estimated arrival.
        </p>
      )}
    </section>
  );
}
