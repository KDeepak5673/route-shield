import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { generateRoutes } from "../services/route.service";
import type { RouteRequest, RouteResponse } from "../types/route.types";
import { apiFailure, retryDelay } from "../utils/apiFailure";

export interface SuccessfulAnalysis {
  request: Readonly<RouteRequest>;
  result: RouteResponse;
}

export function useTripAnalysis(
  matchesRequest: (request: RouteRequest) => boolean,
) {
  const [analysis, setAnalysis] = useState<SuccessfulAnalysis | null>(null);
  const submitting = useRef(false);
  const [blockedUntil, setBlockedUntil] = useState(0);
  useEffect(() => {
    if (!blockedUntil) return;
    let timer: number;
    function release() {
      const remaining = blockedUntil - Date.now();
      if (remaining <= 0) setBlockedUntil(0);
      else timer = window.setTimeout(release, Math.min(remaining, 2147483647));
    }
    release();
    return () => window.clearTimeout(timer);
  }, [blockedUntil]);
  const mutation = useMutation({
    mutationFn: generateRoutes,
    retry: false,
    // Report offline errors explicitly instead of queuing a trip for reconnect.
    networkMode: "always",
    onSuccess(result, request) {
      setAnalysis({ request, result });
    },
    onError(error) {
      const delay = retryDelay(error);
      if (delay) setBlockedUntil(Date.now() + delay);
    },
    onSettled() {
      submitting.current = false;
    },
  });
  function submit(snapshot: RouteRequest) {
    if (submitting.current || mutation.isPending || blockedUntil) return;
    submitting.current = true;
    mutation.mutate(snapshot);
  }
  function analyze(request: RouteRequest) {
    submit(
      Object.freeze({
        ...request,
        origin: Object.freeze({ ...request.origin }),
        destination: Object.freeze({ ...request.destination }),
      }),
    );
  }
  const failed = mutation.isError ? mutation.variables : undefined;
  const problem = apiFailure(mutation.error);
  const failure = failed
    ? {
        request: failed,
        message: problem.message,
        blockedUntil,
        retry: problem.retryable ? () => submit(failed) : undefined,
      }
    : undefined;
  return {
    analysis,
    analyze,
    failure,
    isPending: mutation.isPending,
    pendingRequest: mutation.isPending ? mutation.variables : undefined,
    error: mutation.error,
    isStale: analysis !== null && !matchesRequest(analysis.request),
  };
}
