import type { Variable } from "../types/forecast.types";

export const HOURS = 48;
export const PLAYBACK_MS = 750;
export const VARIABLES: Variable[] = [
  "wind_mph",
  "rain_in_per_hour",
  "snow_in_per_hour",
];
// Display saturation values only. These are independent of truck risk thresholds.
export const WEATHER = {
  wind_mph: { label: "Wind", unit: "mph", scale: 40, empty: "Calm wind" },
  rain_in_per_hour: {
    label: "Rain",
    unit: "in/hr",
    scale: 0.5,
    empty: "No rain",
  },
  snow_in_per_hour: {
    label: "Snow",
    unit: "in/hr",
    scale: 2,
    empty: "No snow",
  },
};
export const COLORS = [
  "#7dd3fc",
  "#0284c7",
  "#4f46e5",
  "#9333ea",
  "#be185d",
] as const;
export const FORECAST_SOURCE = "corridor-forecast";
export const HEATMAP = "corridor-heatmap";
