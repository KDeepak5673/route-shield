import api from "./api";

import type { RouteRequest, RouteResponse } from "../types/route.types";

export async function generateRoutes(
  payload: RouteRequest,
): Promise<RouteResponse> {
  const response = await api.post<RouteResponse>("/trips/analyze/", payload, {
    timeout: 180000,
  });

  const data = response.data;
  if (
    !Array.isArray(data?.routes) ||
    !Array.isArray(data.warnings) ||
    data.routes.some((route) => !route?.id || !Array.isArray(route.checkpoints))
  )
    throw new Error("Invalid analysis response");
  return data;
}
