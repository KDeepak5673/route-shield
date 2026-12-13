import type {
  Checkpoint,
  RouteRequest,
  RouteResponse,
  TruckRoute,
} from "../types/route.types";
import type { CheckpointWeather } from "../types/weather.types";

export const request: RouteRequest = {
  origin: { name: "Denver", lat: 39.74, lng: -104.99 },
  destination: { name: "Boulder", lat: 40.01, lng: -105.27 },
  departure_time: "2099-06-14T15:07:00.000Z",
  load_weight_lb: 35000,
  checkpoint_interval_miles: 25,
};

const weather: CheckpointWeather = {
  status: "AVAILABLE",
  reason: null,
  source: "Open-Meteo",
  wind_mph: 13.2,
  wind_gusts_mph: null,
  rain_in_per_hour: 0.123,
  snow_in_per_hour: 0.456,
  temperature_f: null,
  weather_code: null,
  forecast_time: null,
  forecast_hour_start: null,
  forecast_hour_end: null,
  fetched_at: null,
  missing_fields: [],
};
const hazard = { level: "HIGH", score: 2, reason: "Test condition" } as const;
const point: Checkpoint = {
  id: "mid",
  index: 1,
  type: "CHECKPOINT",
  section_id: "section",
  lat: 39.9,
  lng: -105.1,
  distance_meters: 40233.6,
  distance_miles: 25,
  segment_distance_meters: 40233.6,
  segment_distance_miles: 25,
  eta: "2099-06-14T15:44:00Z",
  eta_method: "maneuver_based",
  weather,
  risk: {
    level: "HIGH",
    score: 2,
    known_max: "HIGH",
    data_complete: true,
    missing_fields: [],
    hazards: { wind: hazard, rain: hazard, snow: hazard },
    explanation: "Test condition",
  },
};

export function route(id: string): TruckRoute {
  return {
    id,
    name: "Route " + id,
    description: "",
    distance_meters: 48280.32,
    distance_miles: 30,
    duration_seconds: 2700,
    departure_time: request.departure_time,
    arrival_time: "2099-06-14T15:52:00Z",
    geometry: {
      type: "LineString",
      coordinates: [
        [-104.99, 39.74],
        [-105.27, 40.01],
      ],
    },
    notices: [],
    critical_violation: false,
    checkpoint_count: 3,
    checkpoint_interval_miles: 25,
    eta_method: "maneuver_based",
    checkpoints: [
      {
        ...point,
        id: "start",
        index: 0,
        type: "ORIGIN",
        distance_miles: 0,
        weather: {
          ...weather,
          wind_mph: 0,
          rain_in_per_hour: 0,
          snow_in_per_hour: 0,
        },
      },
      point,
      {
        ...point,
        id: "end",
        index: 2,
        type: "DESTINATION",
        distance_miles: 30,
        weather: undefined,
        risk: undefined,
      },
    ],
  };
}

export function response(): RouteResponse {
  return {
    ...request,
    route_count: 2,
    routes: [route("A"), route("B")],
    warnings: [],
    recommendation: {
      status: "RECOMMENDED",
      recommended_route_id: "B",
      fastest_route_id: "A",
      fastest_eligible_route_id: "B",
      eligible_route_count: 1,
      excluded_route_count: 1,
      ranked_route_ids: ["B"],
      criteria: [
        "severe_miles",
        "high_miles",
        "average_risk",
        "duration_seconds",
      ],
      deciding_criterion: "only_eligible_route",
      explanation: "Only eligible route",
      extra_duration_seconds: 0,
      extra_duration_vs_fastest_overall_seconds: 0,
      severe_miles_saved: 0,
      high_miles_saved: 0,
      average_risk_reduction: 0,
    },
  };
}
