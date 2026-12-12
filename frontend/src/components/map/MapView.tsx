import { useEffect, useRef, useState } from "react";

import Map, {
  Source,
  Layer,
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

interface Props {
  routes: TruckRoute[];
  selectedRouteId: string | null;
  onRouteSelect: (id: string) => void;
  origin: Location | null;
  destination: Location | null;
}

const ROUTE_COLORS = [
  "#2563eb",
  "#0d9488",
  "#8b5cf6",
];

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
      interactiveLayerIds={[
        ...routes.map(
          (route) => `route-${route.id}`,
        ),

        ...(routes.length > 0
          ? [CHECKPOINT_LAYER_ID]
          : []),
      ]}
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

      {routes.map((route, index) => {

        const selected =
          route.id === selectedRouteId;

        const color =
          ROUTE_COLORS[index % ROUTE_COLORS.length];

        return (
          <Source
            key={route.id}
            id={`source-${route.id}`}
            type="geojson"
            data={{
              type: "Feature",
              properties: {
                routeId: route.id,
              },
              geometry: route.geometry,
            }}
          >

            <Layer
              id={`outline-${route.id}`}
              type="line"
              layout={{
                "line-cap": "round",
                "line-join": "round",
              }}
              paint={{
                "line-color": "#ffffff",
                "line-width": selected ? 9 : 6,
                "line-opacity": 0.9,
              }}
            />

            <Layer
              id={`route-${route.id}`}
              type="line"
              layout={{
                "line-cap": "round",
                "line-join": "round",
              }}
              paint={{
                "line-color": color,
                "line-width": selected ? 6 : 3.5,
                "line-opacity": selected ? 1 : 0.55,
              }}
            />

          </Source>
        );
      })}

      <CheckpointLayer
        routes={routes}
        selectedRouteId={selectedRouteId}
      />

      {origin && (
        <Marker
          latitude={origin.lat}
          longitude={origin.lng}
          anchor="bottom"
        >
          <div className="rounded-full border-2 border-white bg-blue-600 px-2.5 py-1.5 font-bold text-white shadow">
            A
          </div>
        </Marker>
      )}

      {destination && (
        <Marker
          latitude={destination.lat}
          longitude={destination.lng}
          anchor="bottom"
        >
          <div className="rounded-full border-2 border-white bg-slate-900 px-2.5 py-1.5 font-bold text-white shadow">
            B
          </div>
        </Marker>
      )}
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