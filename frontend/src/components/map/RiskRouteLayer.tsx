import { useMemo } from "react";

import {
  Source,
  Layer,
} from "react-map-gl/maplibre";

import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
} from "geojson";

import type {
  TruckRoute,
} from "../../types/route.types";

import {
  RISK_CONFIG,
} from "../../constants/risk.constants";

interface Props {
  routes: TruckRoute[];
  selectedRouteId: string | null;
}

export const RISK_ROUTE_LAYER_IDS = [
  "route-risk-other",
  "route-risk-selected",
];

type RouteGeometry = LineString | MultiLineString;

export default function RiskRouteLayer({
  routes,
  selectedRouteId,
}: Props) {
  const data = useMemo<FeatureCollection<RouteGeometry>>(
    () => ({
      type: "FeatureCollection",

      features: routes.flatMap(
        (route): Feature<RouteGeometry>[] => {
          const selected =
            route.id === selectedRouteId;

          const segments = route.risk_segments ?? [];

          if (segments.length === 0) {
            return [
              {
                type: "Feature",
                geometry: route.geometry,

                properties: {
                  routeId: route.id,
                  selected,
                  riskLevel: "UNKNOWN",
                  color: RISK_CONFIG.UNKNOWN.color,
                },
              },
            ];
          }

          return segments.map((segment) => ({
            type: "Feature",

            id: segment.id,

            geometry: segment.geometry,

            properties: {
              routeId: route.id,
              segmentId: segment.id,
              selected,

              riskLevel: segment.risk_level,

              color:
                RISK_CONFIG[segment.risk_level].color,
            },
          }));
        },
      ),
    }),

    [routes, selectedRouteId],
  );

  if (routes.length === 0) {
    return null;
  }

  return (
    <Source
      id="risk-route-source"
      type="geojson"
      data={data}
    >
      <Layer
        id="route-risk-other"
        type="line"
        filter={[
          "==",
          ["get", "selected"],
          false,
        ]}
        layout={{
          "line-cap": "round",
          "line-join": "round",
        }}
        paint={{
          "line-color": ["get", "color"],
          "line-width": 4,
          "line-opacity": 0.5,
        }}
      />

      <Layer
        id="route-risk-outline"
        type="line"
        filter={[
          "==",
          ["get", "selected"],
          true,
        ]}
        layout={{
          "line-cap": "round",
          "line-join": "round",
        }}
        paint={{
          "line-color": "#ffffff",
          "line-width": 9,
          "line-opacity": 1,
        }}
      />

      <Layer
        id="route-risk-selected"
        type="line"
        filter={[
          "==",
          ["get", "selected"],
          true,
        ]}
        layout={{
          "line-cap": "round",
          "line-join": "round",
        }}
        paint={{
          "line-color": ["get", "color"],
          "line-width": 6,
          "line-opacity": 1,
        }}
      />
    </Source>
  );
}