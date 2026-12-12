import api from "./api";

import type {
  RouteRequest,
  RouteResponse,
} from "../types/route.types";

export async function generateRoutes(
  payload: RouteRequest,
): Promise<RouteResponse> {

  const response = await api.post<RouteResponse>(
    "/routes/generate/",
    payload,
    {
      timeout: 75000,
    },
  );

  return response.data;
}