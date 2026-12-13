import api from "./api";

import type {
  RouteRequest,
  RouteResponse,
} from "../types/route.types";

export async function generateRoutes(
  payload: RouteRequest,
): Promise<RouteResponse> {

  const response = await api.post<RouteResponse>(
    "/trips/analyze/",
    payload,
    {
      timeout: 180000,
    },
  );

  return response.data;
}