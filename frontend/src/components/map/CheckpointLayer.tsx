import { useMemo } from "react";

import { Source, Layer } from "react-map-gl/maplibre";

import type {
  FeatureCollection,
  Point,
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

export const CHECKPOINT_LAYER_ID = "route-checkpoints";



export default function CheckpointLayer({
  routes,
  selectedRouteId,
}: Props) {

  const data = useMemo<FeatureCollection<Point>>(
    () => ({
      type: "FeatureCollection",

      features: routes.flatMap((route) =>

        (route.checkpoints ?? [])
          .filter(
            (checkpoint) =>
              checkpoint.type === "CHECKPOINT",
          )
          .map((checkpoint) => ({
            type: "Feature" as const,

            id: checkpoint.id,

            geometry: {
              type: "Point" as const,
              coordinates: [
                checkpoint.lng,
                checkpoint.lat,
              ],
            },

            properties: {
              checkpointId: checkpoint.id,
              routeId: route.id,

              distanceMiles:
                checkpoint.distance_miles,

              selected:
                route.id === selectedRouteId,

              riskLevel:
                checkpoint.risk?.level ?? "UNKNOWN",

              color:
                RISK_CONFIG[
                  checkpoint.risk?.level ?? "UNKNOWN"
                ].color,
            },
          })),
      ),
    }),

    [routes, selectedRouteId],
  );

  if (routes.length === 0) {
    return null;
  }

  return (
    <Source
      id="checkpoint-source"
      type="geojson"
      data={data}
    >
      <Layer
        id={CHECKPOINT_LAYER_ID}
        type="circle"
        paint={{
          "circle-radius": [
            "case",
            ["==", ["get", "selected"], true],
            5,
            3,
          ],

          "circle-color": [
            "get",
            "color",
          ],

          "circle-stroke-width": 1.5,

          "circle-stroke-color": "#ffffff",

          "circle-opacity": [
            "case",
            ["==", ["get", "selected"], true],
            1,
            0.4,
          ],
        }}
      />
    </Source>
  );
}