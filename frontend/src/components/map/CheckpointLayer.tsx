import { memo, useMemo } from "react";
import { Source, Layer } from "react-map-gl/maplibre";
import type { ExpressionSpecification } from "maplibre-gl";
import type { TruckRoute } from "../../types/route.types";
import { checkpointFeatures } from "../../utils/mapGeometry";
import { CHECKPOINT_LAYER_ID } from "../../constants/map.constants";

interface Props {
  routes: TruckRoute[];
  selectedRouteId: string | null;
  alternatives: boolean;
  visible: boolean;
}
export default memo(function CheckpointLayer({
  routes,
  selectedRouteId,
  alternatives,
  visible,
}: Props) {
  const data = useMemo(() => checkpointFeatures(routes), [routes]);
  const selected: ExpressionSpecification = [
    "==",
    ["get", "routeId"],
    selectedRouteId ?? "",
  ];
  if (!routes.length) return null;
  return (
    <Source id="checkpoint-source" type="geojson" data={data}>
      <Layer
        id={CHECKPOINT_LAYER_ID}
        type="circle"
        filter={alternatives ? ["has", "routeId"] : selected}
        layout={{
          visibility: visible ? "visible" : "none",
          "circle-sort-key": ["case", selected, 1, 0],
        }}
        paint={{
          "circle-radius": ["case", selected, 5, 3],
          "circle-color": ["get", "color"],
          "circle-stroke-width": 1.5,
          "circle-stroke-color": "#ffffff",
          "circle-opacity": ["case", selected, 1, 0.45],
        }}
      />
    </Source>
  );
});
