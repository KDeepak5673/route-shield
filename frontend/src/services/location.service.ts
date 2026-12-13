import api from "./api";
import type { LocationSearchResponse } from "../types/route.types";
import { retryDelay } from "../utils/apiFailure";
import { AxiosError } from "axios";

// A new query or switching fields must not bypass the provider's cooldown.
let resumeAt = 0;
export async function searchLocations(query: string, signal?: AbortSignal) {
  if (Date.now() < resumeAt)
    throw new AxiosError("Search paused", "RATE_LIMITED");
  try {
    const { data } = await api.get<LocationSearchResponse>(
      "/locations/search/",
      { params: { q: query, limit: 5 }, signal },
    );
    if (!Array.isArray(data?.locations))
      throw new Error("Invalid location response");
    return data.locations;
  } catch (error) {
    const delay = retryDelay(error);
    if (delay) resumeAt = Math.max(resumeAt, Date.now() + delay);
    throw error;
  }
}
