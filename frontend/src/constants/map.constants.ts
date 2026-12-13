export const CHECKPOINT_LAYER_ID = "route-checkpoints";
export const OTHER_ROUTE_LAYER_ID = "route-risk-other";
export const SELECTED_ROUTE_LAYER_ID = "route-risk-selected";
export const ROUTE_OUTLINE_LAYER_ID = "route-risk-outline";
export const RISK_ROUTE_LAYER_IDS = [
  OTHER_ROUTE_LAYER_ID,
  SELECTED_ROUTE_LAYER_ID,
];
export interface MapLayers {
  checkpoints: boolean;
  alternatives: boolean;
  legend: boolean;
}
export const DEFAULT_LAYERS: MapLayers = {
  checkpoints: true,
  alternatives: true,
  legend: true,
};

// Insert the independent Phase 8 forecast using beforeId=OTHER_ROUTE_LAYER_ID.
// ETA risk lines, checkpoints and DOM markers stay above that overlay.
