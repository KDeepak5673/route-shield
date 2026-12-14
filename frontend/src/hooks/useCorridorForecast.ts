import { createContext, useEffect, useMemo, useState } from "react";
import { hashKey, useQuery } from "@tanstack/react-query";
import type { RouteResponse } from "../types/route.types";
import type { Variable } from "../types/forecast.types";
import { apiFailure, retryDelay } from "../utils/apiFailure";
import { fetchForecast, InvalidForecast } from "../services/forecast.service";
import { forecastFrame, samplesFor } from "../utils/forecast";
import { useForecastPlayback } from "./useForecastPlayback";

export function useCorridorForecast(result?: RouteResponse) {
  const points = useMemo(() => samplesFor(result?.forecast_corridor), [result]);
  const [session, setSession] = useState({
    result,
    revision: 0,
    visible: false,
  });
  // Reset only the forecast, including when the provider reuses all route IDs.
  if (session.result !== result)
    setSession({ result, revision: session.revision + 1, visible: false });
  const [variable, setVariable] = useState<Variable>("wind_mph");
  const [until, setUntil] = useState(0);
  useEffect(() => {
    if (!until) return;
    let timer: number;
    function release() {
      const ms = until - Date.now();
      if (ms > 0) timer = window.setTimeout(release, Math.min(ms, 2147483647));
      else setUntil(0);
    }
    release();
    return () => window.clearTimeout(timer);
  }, [until]);
  // Explicit first enable and refresh only. Consuming the signal lets Query
  // cancel an abandoned corridor when this observer changes analysis.
  // Avoid serializing up to 120 coordinates on each playback tick.
  const queryKey = useMemo(
    () => ["corridor", session.revision, result?.analysis_timestamp, points],
    [session.revision, result?.analysis_timestamp, points],
  );
  const queryHash = useMemo(() => hashKey(queryKey), [queryKey]);
  const query = useQuery({
    queryKey,
    queryHash,
    queryFn: async ({ signal }) => {
      if (!points) throw new InvalidForecast();
      try {
        return await fetchForecast(points, signal);
      } catch (error) {
        const delay = retryDelay(error);
        if (!signal.aborted && delay) setUntil(Date.now() + delay);
        throw error;
      }
    },
    enabled: false,
    staleTime: Infinity,
    retry: false,
    networkMode: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
  });
  const { data, isFetching, error } = query;
  const available = !!data && data.status !== "UNAVAILABLE";
  const playback = useForecastPlayback(
    session.visible && available && !isFetching,
    query.dataUpdatedAt,
  );
  const frame = useMemo(
    () =>
      session.visible && available
        ? forecastFrame(data, variable, playback.hour)
        : undefined,
    [session.visible, available, data, variable, playback.hour],
  );
  function refresh() {
    if (points && !isFetching && !until)
      void query.refetch({ cancelRefetch: false });
  }
  function toggle() {
    if (!session.visible && !data && !error) refresh();
    setSession((prev) => ({ ...prev, visible: !prev.visible }));
  }
  return {
    ...playback,
    variable,
    setVariable,
    visible: session.visible,
    toggle,
    frame,
    data,
    canLoad: !!points,
    hasTrip: !!result,
    refresh,
    isFetching,
    until,
    error:
      error instanceof InvalidForecast
        ? "Invalid forecast response. Try refreshing."
        : error
          ? apiFailure(error).message
          : undefined,
  };
}
export const ForecastContext = createContext<ReturnType<
  typeof useCorridorForecast
> | null>(null);
