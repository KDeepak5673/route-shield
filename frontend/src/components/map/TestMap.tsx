import Map, {
  NavigationControl,
  FullscreenControl,
} from "react-map-gl/maplibre";

import "maplibre-gl/dist/maplibre-gl.css";

export default function TestMap() {
  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        background: "#e2e8f0",
      }}
    >
      <Map
        initialViewState={{
          longitude: -98.5795,
          latitude: 39.8283,
          zoom: 4,
        }}
        mapStyle="https://tiles.openfreemap.org/styles/liberty"
        style={{
          width: "100%",
          height: "100%",
        }}
        onLoad={() => {
          console.log("Map loaded successfully");
        }}
        onError={(event) => {
          console.error("Map error:", event.error);
        }}
      >
        <NavigationControl position="top-right" />

        <FullscreenControl position="top-right" />
      </Map>
    </div>
  );
}