export type RecommendationStatus =
  | "RECOMMENDED"
  | "NO_ELIGIBLE_ROUTE"
  | "NO_ROUTES";

export type RankingCriterion =
  | "severe_miles"
  | "high_miles"
  | "average_risk"
  | "duration_seconds";

export type DecidingCriterion =
  | RankingCriterion
  | "only_eligible_route"
  | "tie_breaker";

export interface ExclusionReason {
  code: string;
  message: string;
}

export interface RouteRecommendation {
  eligible: boolean;
  reasons: ExclusionReason[];

  rank: number | null;

  is_recommended: boolean;
  is_fastest: boolean;
  is_fastest_eligible: boolean;

  deciding_criterion: DecidingCriterion | null;

  explanation: string;
}

export interface TripRecommendation {
  status: RecommendationStatus;

  recommended_route_id: string | null;
  fastest_route_id: string | null;
  fastest_eligible_route_id: string | null;

  eligible_route_count: number;
  excluded_route_count: number;

  ranked_route_ids: string[];

  criteria: RankingCriterion[];

  deciding_criterion: DecidingCriterion | null;

  explanation: string;

  extra_duration_seconds: number | null;

  extra_duration_vs_fastest_overall_seconds:
    number | null;

  severe_miles_saved: number | null;
  high_miles_saved: number | null;
  average_risk_reduction: number | null;
}