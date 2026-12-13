import api from "./api";
import type { Sample } from "../types/forecast.types";
import { validForecast } from "../utils/forecast";

export class InvalidForecast extends Error {}
export async function fetchForecast(points: Sample[], signal: AbortSignal) {
  const { data } = await api.post<unknown>(
    "/weather/corridor/",
    { points },
    { signal, timeout: 120000 },
  );
  if (!validForecast(data, points))
    throw new InvalidForecast("Invalid corridor forecast");
  return data;
}
