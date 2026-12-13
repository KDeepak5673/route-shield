import type { MultiLineString } from "geojson";

export type RiskLevel =
  | "LOW"
  | "MODERATE"
  | "HIGH"
  | "SEVERE"
  | "NO_TRAVEL"
  | "UNKNOWN";

export interface HazardRisk {
  level: RiskLevel;
  score: number | null;
  reason: string;
}

export interface CheckpointRisk {
  level: RiskLevel;
  score: number | null;
  known_max: RiskLevel;
  data_complete: boolean;
  missing_fields: string[];

  hazards: {
    wind: HazardRisk;
    rain: HazardRisk;
    snow: HazardRisk;
  };

  explanation: string;
}

export interface RiskSegment {
  id: string;
  route_id: string;

  start_checkpoint_id: string;
  end_checkpoint_id: string;

  start_distance_meters: number;
  end_distance_meters: number;

  distance_meters: number;
  distance_miles: number;

  risk_level: RiskLevel;
  risk_score: number | null;

  geometry: MultiLineString;
}

export interface RouteRiskSummary {
  max_risk: RiskLevel;
  max_known_risk: RiskLevel;

  average_risk: number | null;

  assessment_complete: boolean;
  has_no_travel: boolean;
  has_unknown: boolean;

  low_miles: number;
  moderate_miles: number;
  high_miles: number;
  severe_miles: number;
  no_travel_miles: number;
  unknown_miles: number;

  distance_meters_by_risk: Record<RiskLevel, number>;
  distance_miles_by_risk: Record<RiskLevel, number>;
  risk_distribution: Record<RiskLevel, number>;
  checkpoint_counts: Record<RiskLevel, number>;
}