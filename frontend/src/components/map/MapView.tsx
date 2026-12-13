import { useEffect, useRef, useState } from "react";

import Map, {
  NavigationControl,
  FullscreenControl,
  Marker,
} from "react-map-gl/maplibre";

import type { MapRef } from "react-map-gl/maplibre";

import { LngLatBounds } from "maplibre-gl";

import "maplibre-gl/dist/maplibre-gl.css";

import type {
  TruckRoute,
  Location,
} from "../../types/route.types";

import CheckpointLayer, {
  CHECKPOINT_LAYER_ID,
} from "./CheckpointLayer";

import CheckpointPopup from "./CheckpointPopup";

import RiskRouteLayer, {
  RISK_ROUTE_LAYER_IDS,
} from "./RiskRouteLayer";

import {
  RISK_CONFIG,
} from "../../constants/risk.constants";

interface Props {
  routes: TruckRoute[];
  selectedRouteId: string | null;
  onRouteSelect: (id: string) => void;
  origin: Location | null;
  destination: Location | null;
}


export default function MapView({
  routes,
  selectedRouteId,
  onRouteSelect,
  origin,
  destination,
}: Props) {

  const mapRef = useRef<MapRef>(null);

  const [mapReady, setMapReady] = useState(false);

  const [checkpointSelection, setCheckpointSelection] =
    useState<{
      routeId: string;
      checkpointId: string;
    } | null>(null);

  const checkpointRoute = routes.find(
    (route) =>
      route.id === checkpointSelection?.routeId &&
      route.id === selectedRouteId,
  );

  const selectedCheckpoint =
    checkpointRoute?.checkpoints?.find(
      (checkpoint) =>
        checkpoint.id ===
        checkpointSelection?.checkpointId,
    );

  useEffect(() => {

    if (!mapReady || routes.length === 0) return;

    const bounds = new LngLatBounds();

    for (const route of routes) {

      for (const point of route.geometry.coordinates) {
        bounds.extend([point[0], point[1]]);
      }
    }

    if (!bounds.isEmpty()) {
      mapRef.current?.fitBounds(bounds, {
        padding: 60,
        duration: 700,
        maxZoom: 12,
      });
    }

  }, [routes, mapReady]);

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

  const activeRoute = routes.find(
    (route) => route.id === selectedRouteId,
  );

  const originCheckpoint =
    activeRoute?.checkpoints?.find(
      (checkpoint) => checkpoint.type === "ORIGIN",
    );

  const destinationCheckpoint =
    activeRoute?.checkpoints?.find(
      (checkpoint) => checkpoint.type === "DESTINATION",
    );

  return (
    <Map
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
      onLoad={() => setMapReady(true)}
      interactiveLayerIds={
        routes.length > 0
          ? [
            ...RISK_ROUTE_LAYER_IDS,
            CHECKPOINT_LAYER_ID,
          ]
          : []
      }
      onClick={(event) => {

        const checkpointFeature =
          event.features?.find(
            (feature) =>
              feature.layer.id ===
              CHECKPOINT_LAYER_ID,
          );

        if (checkpointFeature) {

          const routeId =
            checkpointFeature.properties?.routeId;

          const checkpointId =
            checkpointFeature.properties?.checkpointId;

          if (
            typeof routeId === "string" &&
            typeof checkpointId === "string"
          ) {
            onRouteSelect(routeId);

            setCheckpointSelection({
              routeId,
              checkpointId,
            });

            return;
          }
        }

        setCheckpointSelection(null);

        const routeFeature =
          event.features?.find(
            (feature) =>
              feature.layer.id.startsWith("route-"),
          );

        const routeId =
          routeFeature?.properties?.routeId;

        if (typeof routeId === "string") {
          onRouteSelect(routeId);
        }

      }}
    >

      <NavigationControl position="top-right" />

      <FullscreenControl position="top-right" />

      <RiskRouteLayer
        routes={routes}
        selectedRouteId={selectedRouteId}
      />

      <CheckpointLayer
        routes={routes}
        selectedRouteId={selectedRouteId}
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
        if (!location && !checkpoint) return null;

        const lat = checkpoint?.lat ?? location!.lat;
        const lng = checkpoint?.lng ?? location!.lng;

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
              aria-label={`${name}: ${RISK_CONFIG[level].label} risk`}
              title={`${name}: ${RISK_CONFIG[level].label}`}
              className="rounded-full border-2 border-white px-2.5 py-1.5 font-bold text-white shadow"
              style={{
                backgroundColor: RISK_CONFIG[level].color,
              }}
              onClick={(event) => {
                event.stopPropagation();

                if (checkpoint && activeRoute) {
                  setCheckpointSelection({
                    routeId: activeRoute.id,
                    checkpointId: checkpoint.id,
                  });
                }
              }}
            >
              {label}
            </button>
          </Marker>
        );
      })}
      {selectedCheckpoint && checkpointRoute && (
        <CheckpointPopup
          checkpoint={selectedCheckpoint}
          routeName={checkpointRoute.name}
          onClose={() => {
            setCheckpointSelection(null);
          }}
        />
      )}

    </Map>
  );
}