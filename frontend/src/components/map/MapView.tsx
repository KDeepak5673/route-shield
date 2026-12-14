import { useCallback, useMemo, useEffect, useRef, useState } from "react";

import Map, { NavigationControl, Marker } from "react-map-gl/maplibre";

import type { MapRef } from "react-map-gl/maplibre";

import { buildBounds, pickFeature, validPoint } from "../../utils/mapGeometry";
import MapToolbar, { type LayerProps } from "./MapToolbar";
import MapStatus, { type MapState } from "./MapStatus";

import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

import type { Checkpoint, TruckRoute, Location } from "../../types/route.types";

import CheckpointLayer from "./CheckpointLayer";
import {
  CHECKPOINT_LAYER_ID,
  RISK_ROUTE_LAYER_IDS,
  SELECTED_ROUTE_LAYER_ID,
} from "../../constants/map.constants";

import CheckpointPopup from "./CheckpointPopup";

import WeatherHeatmapLayer from "./WeatherHeatmapLayer";
import RiskRouteLayer from "./RiskRouteLayer";

import { RISK_CONFIG } from "../../constants/risk.constants";

interface Props extends LayerProps {
  routes: TruckRoute[];
  selectedRouteId: string | null;
  onRouteSelect: (id: string) => void;
  inspecting?: boolean;
  selectedCheckpoint?: Checkpoint;
  onCheckpointSelect: (
    routeId: string,
    checkpointId: string,
    detailed?: boolean,
  ) => void;
  onCheckpointClear: () => void;
  origin: Location | null;
  destination: Location | null;
}

export default function MapView({
  routes,
  selectedRouteId,
  onRouteSelect,
  selectedCheckpoint,
  inspecting,
  onCheckpointSelect,
  onCheckpointClear,
  origin,
  destination,
  layers,
  onLayers,
}: Props) {
  const mapRef = useRef<MapRef>(null);

  const [status, setStatus] = useState<MapState>("loading");
  const [attempt, setAttempt] = useState(0);
  // A stalled style request may never emit a load or error event. Offer manual retry only.
  useEffect(() => {
    if (status !== "loading") return;
    const timer = window.setTimeout(() => setStatus("style"), 30000);
    return () => window.clearTimeout(timer);
  }, [status, attempt]);
  const mapReady = status === "ready" || status === "tiles";
  const bounds = useMemo(() => buildBounds(routes), [routes]);
  const selectedBounds = selectedRouteId
    ? bounds.byId.get(selectedRouteId)
    : null;
  const fit = useCallback((box: typeof bounds.all) => {
    const map = mapRef.current;
    if (!map || !box) return;
    const { clientWidth, clientHeight } = map.getContainer();
    const padding = Math.min(
      72,
      Math.floor(Math.min(clientWidth, clientHeight) * 0.21),
    );
    map.fitBounds(box, {
      padding,
      maxZoom: 12,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 600,
    });
  }, []);
  // A new response has a fresh routes array even if HERE reuses the IDs.
  useEffect(() => {
    if (mapReady) fit(bounds.all);
  }, [mapReady, bounds, fit]);

  useEffect(() => {
    if (!mapReady) return;

    const map = mapRef.current?.getMap();

    if (!map) return;

    const observer = new ResizeObserver(() => {
      map.resize();
    });

    observer.observe(map.getContainer());

    return () => observer.disconnect();
  }, [mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !selectedCheckpoint || !map) return;
    const { lng, lat } = selectedCheckpoint;
    // Returning to preview after a resize can expose a point outside the new bounds.
    if (validPoint([lng, lat]) && !map.getBounds().contains([lng, lat])) {
      map.panTo([lng, lat], {
        animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      });
    }
  }, [mapReady, selectedCheckpoint, inspecting]);

  const activeRoute = routes.find((route) => route.id === selectedRouteId);

  const originCheckpoint = activeRoute?.checkpoints?.find(
    (checkpoint) => checkpoint.type === "ORIGIN",
  );

  const destinationCheckpoint = activeRoute?.checkpoints?.find(
    (checkpoint) => checkpoint.type === "DESTINATION",
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <MapToolbar
        layers={layers}
        onLayers={onLayers}
        fitAll={mapReady && bounds.all ? () => fit(bounds.all) : undefined}
        fitSelected={
          mapReady && selectedBounds ? () => fit(selectedBounds) : undefined
        }
      />
      <div className="relative min-h-0 flex-1 [container-type:size]">
        <Map
          workerUrl={workerUrl}
          key={attempt}
          ref={mapRef}
          initialViewState={{
            latitude: 39.8283,
            longitude: -98.5795,
            zoom: 4,
          }}
          mapStyle={
            import.meta.env.VITE_MAP_STYLE_URL ||
            "https://tiles.openfreemap.org/styles/liberty"
          }
          style={{
            width: "100%",
            height: "100%",
          }}

          onLoad={() => setStatus("ready")}
          onError={(event) => {
            // React Map GL reports constructor failures with a null target.
            if (
              !event.target ||
              /webgl.*(initializ|support|context creation)/i.test(
                event.error.message,
              )
            ) {
              setStatus("webgl");
              return;
            }
            const styleFailure =
              !("sourceId" in event) &&
              !("tile" in event) &&
              !mapReady &&
              !event.target.getStyle()?.layers;
            setStatus((current) =>
              current === "loading" && styleFailure
                ? "style"
                : current === "ready"
                  ? "tiles"
                  : current,
            );
          }}
          interactiveLayerIds={
            !mapReady || !routes.length
              ? []
              : [
                  ...(layers.alternatives
                    ? RISK_ROUTE_LAYER_IDS
                    : [SELECTED_ROUTE_LAYER_ID]),
                  ...(layers.checkpoints ? [CHECKPOINT_LAYER_ID] : []),
                ]
          }
          onClick={(event) => {
            if (!mapReady) return;
            const hit = pickFeature(
              event.features ?? [],
              selectedRouteId,
              layers.alternatives,
              layers.checkpoints,
            );
            if (hit?.checkpointId) {
              onCheckpointSelect(hit.routeId, hit.checkpointId);
              return;
            }
            onCheckpointClear();
            if (hit) onRouteSelect(hit.routeId);
          }}
        >
          <NavigationControl position="top-right" />
          <RiskRouteLayer
            routes={routes}
            selectedRouteId={selectedRouteId}
            alternatives={layers.alternatives}
          />
          {mapReady && <WeatherHeatmapLayer/>}
          <CheckpointLayer
            routes={routes}
            selectedRouteId={selectedRouteId}
            alternatives={layers.alternatives}
            visible={layers.checkpoints}
          />
          {[
            {
              label: "A",
              location: origin,
              checkpoint: originCheckpoint,
              name: "Origin",
            },
            {
              label: "B",
              location: destination,
              checkpoint: destinationCheckpoint,
              name: "Destination",
            },
          ].map(({ label, location, checkpoint, name }) => {
            const position = checkpoint ?? location;
            if (!position || !validPoint([position.lng, position.lat]))
              return null;
            const { lat, lng } = position;

            const level = checkpoint?.risk?.level ?? "UNKNOWN";

            return (
              <Marker
                key={label}
                latitude={lat}
                longitude={lng}
                anchor="bottom"
              >
                <button
                  type="button"
                  disabled={!checkpoint}
                  aria-label={`${label} • ${name}: ${RISK_CONFIG[level].label} risk`}
                  title={`${name}: ${RISK_CONFIG[level].label}`}
                  className="rounded-full border-2 border-white px-2.5 py-1.5 font-bold shadow"
                  style={{
                    backgroundColor: RISK_CONFIG[level].color,
                    color: level === "NO_TRAVEL" ? "#fff" : "#0f172a",
                  }}
                  onClick={(event) => {
                    event.stopPropagation();

                    if (checkpoint && activeRoute) {
                      onCheckpointSelect(activeRoute.id, checkpoint.id);
                    }
                  }}
                >
                  {label}
                </button>
              </Marker>
            );
          })}
          {/* Table inspection remains independent of intermediate circle visibility. */}
          {!inspecting &&
            selectedCheckpoint &&
            validPoint([selectedCheckpoint.lng, selectedCheckpoint.lat]) &&
            activeRoute && (
              <CheckpointPopup
                checkpoint={selectedCheckpoint}
                routeName={activeRoute.name}
                onInspect={() =>
                  onCheckpointSelect(
                    activeRoute.id,
                    selectedCheckpoint.id,
                    true,
                  )
                }
                onClose={() => {
                  onCheckpointClear();
                }}
              />
            )}
        </Map>
        <MapStatus
          state={status}
          empty={!routes.length}
          dismiss={() => setStatus("ready")}
          retry={() => {
            setStatus("loading");
            setAttempt((n) => n + 1);
          }}
        />
      </div>
    </div>
  );
}
