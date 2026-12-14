import RenderBoundary from "../components/layout/RenderBoundary";
import { useState } from "react";
import { useTripPlanner } from "../hooks/useTripPlanner";
import { useTripAnalysis } from "../hooks/useTripAnalysis";
import { useRouteSelection } from "../hooks/useRouteSelection";
import DashboardShell from "../components/layout/DashboardShell";
import PlanningSidebar from "../components/layout/PlanningSidebar";
import RouteResults from "../components/layout/RouteResults";
import ForecastProvider from "../components/forecast/ForecastProvider";
import ForecastPanel from "../components/forecast/ForecastPanel";
import MapWorkspace from "../components/map/MapWorkspace";
import type { TruckRoute } from "../types/route.types";

const EMPTY_ROUTES: TruckRoute[] = [];
export default function Dashboard() {
  const planner = useTripPlanner();
  const { origin, destination } = planner;
  const {
    analysis,
    analyze,
    failure,
    isPending,
    pendingRequest,
    error,
    isStale,
  } = useTripAnalysis(planner.matchesRequest);
  const result = analysis?.result;
  const selection = useRouteSelection(analysis);
  const {
    selectedRouteId,
    selectRoute,
    selectedCheckpoint,
    selectCheckpoint,
    clearCheckpoint,
  } = selection;
  const [plannerExpanded, setPlannerExpanded] = useState(true);

  return (
    <RenderBoundary area="dashboard">
      <DashboardShell
        panel={(showMap) => (
          <PlanningSidebar
            planner={planner}
            expanded={plannerExpanded}
            onToggle={() => setPlannerExpanded((value) => !value)}
            onAnalyze={analyze}
            failure={failure}
            pendingRequest={pendingRequest}
            analyzedRequest={analysis?.request}
            isPending={isPending}
            isStale={isStale}
          >
            {analysis && (
              <RouteResults
                analysis={analysis}
                isStale={isStale}
                isPending={isPending}
                failed={!!error}
                editTrip={() => {
                  setPlannerExpanded(true);
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLInputElement>(
                        '#trip-form [role="combobox"]',
                      )
                      ?.focus(),
                  );
                }}
                selection={selection}
                showMap={showMap}
              />
            )}
          </PlanningSidebar>
        )}
      >
        <RenderBoundary area="route map">
          <ForecastProvider result={result}>
            <MapWorkspace
              forecastPanel={
                <ForecastPanel previous={isStale || isPending || !!error} />
              }
              inspecting={selection.inspecting}
              analyzedWeight={analysis?.request.load_weight_lb}
              stale={isStale}
              riskAnalyzed={result?.risk_analyzed}
              recommendedId={selection.recommendedId}
              routes={result?.routes ?? EMPTY_ROUTES}
              selectedRouteId={selectedRouteId}
              onRouteSelect={selectRoute}
              selectedCheckpoint={selectedCheckpoint}
              onCheckpointSelect={selectCheckpoint}
              onCheckpointClear={clearCheckpoint}
              origin={
                result?.origin ?? (typeof origin === "string" ? null : origin)
              }
              destination={
                result?.destination ??
                (typeof destination === "string" ? null : destination)
              }
            />
          </ForecastProvider>
        </RenderBoundary>
      </DashboardShell>
    </RenderBoundary>
  );
}
