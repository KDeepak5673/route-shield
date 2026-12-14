import type { ReactNode } from "react";
import type { RouteResponse } from "../../types/route.types";
import {
  ForecastContext,
  useCorridorForecast,
} from "../../hooks/useCorridorForecast";

export default function ForecastProvider({
  result,
  children,
}: {
  result?: RouteResponse;
  children: ReactNode;
}) {
  const state = useCorridorForecast(result);
  return (
    <ForecastContext.Provider value={state}>
      {children}
    </ForecastContext.Provider>
  );
}
