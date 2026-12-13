import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  Point,
  Position,
} from "geojson";
import type { TruckRoute } from "../types/route.types";
import { RISK_CONFIG } from "../constants/risk.constants";
import {
  CHECKPOINT_LAYER_ID,
  OTHER_ROUTE_LAYER_ID,
  SELECTED_ROUTE_LAYER_ID,
} from "../constants/map.constants";

type Road = LineString | MultiLineString;
type Bounds = [number, number, number, number];
export function validPoint(p: unknown): p is Position {
  return (
    Array.isArray(p) &&
    Number.isFinite(p[0]) &&
    Math.abs(p[0]) <= 180 &&
    Number.isFinite(p[1]) &&
    Math.abs(p[1]) <= 90
  );
}
function validLine(line: unknown): line is Position[] {
  return Array.isArray(line) && line.length >= 2 && line.every(validPoint);
}
function validRoad(geometry: Road | undefined) {
  return geometry?.type === "LineString"
    ? validLine(geometry.coordinates)
    : geometry?.type === "MultiLineString" &&
        Array.isArray(geometry.coordinates) &&
        geometry.coordinates.length > 0 &&
        geometry.coordinates.every(validLine);
}

export function routeBounds(geometry: Road | undefined): Bounds | null {
  if (!geometry || !validRoad(geometry)) return null;
  const lines =
    geometry.type === "LineString"
      ? [geometry.coordinates]
      : geometry.coordinates;
  const box: Bounds = [180, 90, -180, -90];
  for (const line of lines)
    for (const [x, y] of line) {
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
  return box;
}
function combineBounds(boxes: (Bounds | null)[]): Bounds | null {
  return boxes.reduce<Bounds | null>(
    (a, b) =>
      !a
        ? b
        : !b
          ? a
          : [
              Math.min(a[0], b[0]),
              Math.min(a[1], b[1]),
              Math.max(a[2], b[2]),
              Math.max(a[3], b[3]),
            ],
    null,
  );
}
export function buildBounds(routes: TruckRoute[]) {
  const byId = new Map(
    routes.map((r) => {
      const road =
        routeBounds(r.geometry) ??
        combineBounds(
          (r.risk_segments ?? []).map((s) => routeBounds(s.geometry)),
        );
      const endpoints: Bounds[] = [];
      if (road)
        for (const { type, lng, lat } of r.checkpoints ?? []) {
          if (type !== "CHECKPOINT" && validPoint([lng, lat]))
            endpoints.push([lng, lat, lng, lat]);
        }
      return [r.id, combineBounds([road, ...endpoints])] as const;
    }),
  );
  return { byId, all: combineBounds([...byId.values()]) };
}
export function routeFeatures(routes: TruckRoute[]): FeatureCollection<Road> {
  const features: Feature<Road>[] = [];
  for (const r of routes) {
    const segments = (r.risk_segments ?? []).filter((s) =>
      validRoad(s.geometry),
    );
    if (!segments.length && validRoad(r.geometry)) {
      features.push({
        type: "Feature",
        id: JSON.stringify([r.id]),
        geometry: r.geometry,
        properties: {
          routeId: r.id,
          riskLevel: "UNKNOWN",
          color: RISK_CONFIG.UNKNOWN.color,
        },
      });
    }
    for (const s of segments) {
      features.push({
        type: "Feature",
        id: JSON.stringify([r.id, s.id]),
        geometry: s.geometry,
        properties: {
          routeId: r.id,
          segmentId: s.id,
          riskLevel: s.risk_level,
          color: RISK_CONFIG[s.risk_level].color,
        },
      });
    }
  }
  return { type: "FeatureCollection", features };
}
export function checkpointFeatures(
  routes: TruckRoute[],
): FeatureCollection<Point> {
  const features: Feature<Point>[] = [];
  for (const r of routes)
    for (const p of r.checkpoints ?? []) {
      if (p.type !== "CHECKPOINT" || !validPoint([p.lng, p.lat])) continue;
      const riskLevel = p.risk?.level ?? "UNKNOWN";
      features.push({
        type: "Feature",
        id: JSON.stringify([r.id, p.id]),
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
        properties: {
          routeId: r.id,
          checkpointId: p.id,
          checkpointIndex: p.index,
          distanceMiles: p.distance_miles,
          riskLevel,
          color: RISK_CONFIG[riskLevel].color,
        },
      });
    }
  return { type: "FeatureCollection", features };
}

interface Hit {
  layer: { id: string };
  properties?: Record<string, unknown> | null;
}
export function pickFeature(
  features: Hit[],
  selected: string | null,
  alternatives: boolean,
  checkpoints: boolean,
) {
  let best:
    { routeId: string; checkpointId?: string; priority: number } | undefined;
  for (const { layer, properties } of features) {
    const routeId = properties?.routeId;
    if (typeof routeId !== "string" || (!alternatives && routeId !== selected))
      continue;
    const point = layer.id === CHECKPOINT_LAYER_ID;
    const checkpointId = point ? properties?.checkpointId : undefined;
    if (
      point
        ? !checkpoints || typeof checkpointId !== "string"
        : layer.id !== SELECTED_ROUTE_LAYER_ID &&
          layer.id !== OTHER_ROUTE_LAYER_ID
    )
      continue;
    const priority = (point ? 2 : 0) + (routeId === selected ? 1 : 0);
    // Keep MapLibre's topmost rendered feature for equal priorities.
    if (!best || priority > best.priority)
      best = {
        routeId,
        checkpointId:
          typeof checkpointId === "string" ? checkpointId : undefined,
        priority,
      };
  }
  return best;
}
