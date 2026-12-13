export type WeatherStatus =
  | "AVAILABLE"
  | "PARTIAL"
  | "UNAVAILABLE";

export interface CheckpointWeather {
  status: WeatherStatus;
  reason: string | null;
  source: string;

  wind_mph: number | null;
  wind_gusts_mph: number | null;

  rain_in_per_hour: number | null;
  snow_in_per_hour: number | null;

  temperature_f: number | null;
  weather_code: number | null;

  forecast_time: string | null;
  forecast_hour_start: string | null;
  forecast_hour_end: string | null;

  fetched_at: string | null;

  missing_fields: string[];
}

export interface WeatherCoverage {
  total_checkpoints: number;

  available_checkpoints: number;

  partial_checkpoints: number;

  unavailable_checkpoints: number;

  coverage_percent: number;
}