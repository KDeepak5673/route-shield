import { memo, useMemo } from "react";
import { Source, Layer } from "react-map-gl/maplibre";
import type { FilterSpecification } from "maplibre-gl";
import type { TruckRoute } from "../../types/route.types";
import { routeFeatures } from "../../utils/mapGeometry";
import {
  OTHER_ROUTE_LAYER_ID,
  SELECTED_ROUTE_LAYER_ID,
  ROUTE_OUTLINE_LAYER_ID,
} from "../../constants/map.constants";

interface Props {
  routes: TruckRoute[];
  selectedRouteId: string | null;
  alternatives: boolean;
}
const layout = { "line-cap": "round", "line-join": "round" } as const;
export default memo(function RiskRouteLayer({
  routes,
  selectedRouteId,
  alternatives,
}: Props) {
  const data = useMemo(() => routeFeatures(routes), [routes]);
  const selected: FilterSpecification = [
    "==",
    ["get", "routeId"],
    selectedRouteId ?? "",
  ];
  if (!routes.length) return null;
  return (
    <Source id="risk-route-source" type="geojson" data={data}>
      <Layer
        id={OTHER_ROUTE_LAYER_ID}
        type="line"
        filter={["!=", ["get", "routeId"], selectedRouteId ?? ""]}
        layout={{ ...layout, visibility: alternatives ? "visible" : "none" }}
        paint={{
          "line-color": ["get", "color"],
          "line-width": 4,
          "line-opacity": 0.5,
        }}
      />
      <Layer
        id={ROUTE_OUTLINE_LAYER_ID}
        type="line"
        filter={selected}
        layout={layout}
        paint={{ "line-color": "#ffffff", "line-width": 9, "line-opacity": 1 }}
      />
      <Layer
        id={SELECTED_ROUTE_LAYER_ID}
        type="line"
        filter={selected}
        layout={layout}
        paint={{
          "line-color": ["get", "color"],
          "line-width": 6,
          "line-opacity": 1,
        }}
      />
    </Source>
  );
});
