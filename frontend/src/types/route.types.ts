import type { LineString } from "geojson";

import type {
  CheckpointWeather,
  WeatherCoverage,
} from "./weather.types";

import type {
  CheckpointRisk,
  RiskSegment,
  RouteRiskSummary,
} from "./risk.types";

import type {
  RouteRecommendation,
  TripRecommendation,
} from "./recommendation.types";

export interface Location {
  id?: string | null;
  name: string;
  lat: number;
  lng: number;
  title?: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
}

export interface LocationSearchResponse {
  count: number;
  locations: Location[];
}

export interface RouteRequest {
  origin: Location;
  destination: Location;
  departure_time: string;
  load_weight_lb: number;
  checkpoint_interval_miles: 10 | 25 | 50;
}

export interface RouteNotice {
  code?: string;
  severity?: string;
  title?: string;
}

export type CheckpointType =
  | "ORIGIN"
  | "CHECKPOINT"
  | "DESTINATION";

export type EtaMethod =
  | "maneuver_based"
  | "section_linear";

export interface Checkpoint {
  id: string;
  index: number;
  type: CheckpointType;
  section_id: string;

  lat: number;
  lng: number;

  distance_meters: number;
  distance_miles: number;

  segment_distance_meters: number;
  segment_distance_miles: number;

  eta: string;
  eta_method: EtaMethod;

  weather?: CheckpointWeather;

  risk?: CheckpointRisk;
}

export interface TruckRoute {
  id: string;
  name: string;
  description: string;

  distance_meters: number;
  distance_miles: number;
  duration_seconds: number;

  departure_time: string;
  arrival_time: string;

  geometry: LineString;
  notices: RouteNotice[];

  critical_violation: boolean;

  checkpoint_count: number;
  checkpoint_interval_miles: 10 | 25 | 50;
  eta_method: EtaMethod | "mixed";

  checkpoints: Checkpoint[];

  weather_complete?: boolean;

  weather_coverage?: WeatherCoverage;

  risk_summary?: RouteRiskSummary;
  risk_segments?: RiskSegment[];

  recommendation?: RouteRecommendation;
}

export interface RouteResponse extends RouteRequest {
  forecast_corridor?: import("./forecast.types").Corridor;
  route_count: number;
  routes: TruckRoute[];
  warnings: string[];

  weather_source?: string;

  weather_analyzed?: boolean;

  weather_complete?: boolean;

  analysis_timestamp?: string;

  risk_analyzed?: boolean;
  risk_complete?: boolean;

  recommendation?: TripRecommendation;
}
