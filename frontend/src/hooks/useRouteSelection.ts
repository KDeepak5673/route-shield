import { useState } from "react";
import type { SuccessfulAnalysis } from "./useTripAnalysis";

import { recommendedRoute } from "../utils/routePresentation";
interface Selection {
  request: SuccessfulAnalysis["request"];
  routeId: string;
  checkpointId: string | null;
  detailed?: boolean;
}

export function useRouteSelection(analysis: SuccessfulAnalysis | null) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const result = analysis?.result;
  // Each successful submission has a fresh snapshot, even when IDs repeat.
  const current = selection?.request === analysis?.request ? selection : null;
  const preferred =
    result && recommendedRoute(result.routes, result.recommendation);
  const selectedRoute =
    result?.routes.find((route) => route.id === current?.routeId) ??
    preferred ??
    result?.routes[0];
  const selectedCheckpoint = selectedRoute?.checkpoints.find(
    (point) => point.id === current?.checkpointId,
  );

  function selectRoute(routeId: string) {
    if (
      !analysis ||
      routeId === selectedRoute?.id ||
      !analysis.result.routes.some((route) => route.id === routeId)
    )
      return;
    setSelection({ request: analysis.request, routeId, checkpointId: null });
  }

  function selectCheckpoint(
    routeId: string,
    checkpointId: string,
    detailed = false,
  ) {
    const route = analysis?.result.routes.find((item) => item.id === routeId);
    if (
      !analysis ||
      !route?.checkpoints.some((point) => point.id === checkpointId)
    )
      return;
    setSelection({
      request: analysis.request,
      routeId,
      checkpointId,
      detailed,
    });
  }

  function clearCheckpoint() {
    if (analysis && selectedRoute) {
      setSelection({
        request: analysis.request,
        routeId: selectedRoute.id,
        checkpointId: null,
      });
    }
  }

  return {
    selectedRoute,
    recommendedId: preferred?.id,
    selectedRouteId: selectedRoute?.id ?? null,
    selectedCheckpoint,
    inspecting: Boolean(current?.detailed && selectedCheckpoint),
    selectRoute,
    selectCheckpoint,
    clearCheckpoint,
  };
}
