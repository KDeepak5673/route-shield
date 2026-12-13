import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { generateRoutes } from "../services/route.service";
import type { RouteRequest, RouteResponse } from "../types/route.types";

export interface SuccessfulAnalysis {
  request: Readonly<RouteRequest>;
  result: RouteResponse;
}

export function useTripAnalysis(
  matchesRequest: (request: RouteRequest) => boolean,
) {
  const [analysis, setAnalysis] = useState<SuccessfulAnalysis | null>(null);
  const submitting = useRef(false);
  const mutation = useMutation({
    mutationFn: generateRoutes,
    onSuccess(result, request) {
      setAnalysis({ request, result });
    },
    onSettled() {
      submitting.current = false;
    },
  });

  function analyze(request: RouteRequest) {
    // Guard two submissions in the same render before isPending updates.
    if (submitting.current || mutation.isPending) return;
    const snapshot = Object.freeze({
      ...request,
      origin: Object.freeze({ ...request.origin }),
      destination: Object.freeze({ ...request.destination }),
    });
    submitting.current = true;
    mutation.mutate(snapshot);
  }

  return {
    analysis,
    analyze,
    isPending: mutation.isPending,
    pendingRequest: mutation.isPending ? mutation.variables : undefined,
    error: mutation.error,
    isStale: analysis !== null && !matchesRequest(analysis.request),
  };
}
