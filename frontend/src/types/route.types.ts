import type { LineString } from "geojson";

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
}

export interface RouteResponse extends RouteRequest {
  route_count: number;
  routes: TruckRoute[];
  warnings: string[];
}