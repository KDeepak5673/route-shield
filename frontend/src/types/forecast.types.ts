export interface Sample {
  id: string;
  lat: number;
  lng: number;
}
export type Corridor =
  | {
      status: "AVAILABLE";
      sample_count: number;
      max_samples: number;
      target_spacing_miles: number;
      effective_spacing_miles: number;
      points: (Sample & { route_ids: string[] })[];
    }
  | { status: "UNAVAILABLE"; sample_count: 0; points: [] };

export type Variable = "wind_mph" | "rain_in_per_hour" | "snow_in_per_hour";
export type ForecastPoint = Sample & { fetched_at: string | null } & Record<
    Variable,
    (number | null)[]
  >;
export interface Forecast {
  status: "COMPLETE" | "PARTIAL" | "UNAVAILABLE";
  source: "Open-Meteo";
  reference_time: string;
  generated_at: string;
  horizon_hours: 48;
  step_hours: 1;
  timestamps: string[];
  units: Record<Variable, string>;
  sample_count: number;
  points: ForecastPoint[];
  coverage: Record<Variable, { valid_counts: number[]; percent: number[] }>;
  warnings: string[];
}
