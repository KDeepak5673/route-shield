import api from "./api";
import type { HealthResponse } from "../types/api.types";

export async function getBackendHealth(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  const response = await api.get<HealthResponse>(
    "/health/",
    { signal },
  );

  return response.data;
}