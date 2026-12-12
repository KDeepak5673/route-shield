import api from "./api";

import type {
  LocationSearchResponse,
} from "../types/route.types";

export async function searchLocations(
  query: string,
  signal?: AbortSignal,
) {
  const response =
    await api.get<LocationSearchResponse>(
      "/locations/search/",
      {
        params: {
          q: query,
          limit: 5,
        },
        signal,
      },
    );

  return response.data.locations;
}