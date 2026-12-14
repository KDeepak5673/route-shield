import { useContext, useEffect, useRef } from "react";
import { useMap } from "react-map-gl/maplibre";
import type { GeoJSONSource, HeatmapLayerSpecification } from "maplibre-gl";
import type { forecastFrame } from "../../utils/forecast";
import { ForecastContext } from "../../hooks/useCorridorForecast";
import { OTHER_ROUTE_LAYER_ID } from "../../constants/map.constants";
import {
  COLORS,
  FORECAST_SOURCE,
  HEATMAP,
} from "../../constants/forecast.constants";

const layer: HeatmapLayerSpecification = {
  id: HEATMAP,
  type: "heatmap",
  source: FORECAST_SOURCE,
  paint: {
    "heatmap-weight": ["get", "weight"],
    "heatmap-radius": [
      "interpolate",
      ["linear"],
      ["zoom"],
      3,
      16,
      7,
      48,
      10,
      86,
      14,
      115,
    ],
    "heatmap-intensity": [
      "interpolate",
      ["linear"],
      ["zoom"],
      3,
      0.65,
      8,
      1.5,
      12,
      2,
    ],
    "heatmap-opacity": 0.76,
    "heatmap-color": [
      "interpolate",
      ["linear"],
      ["heatmap-density"],
      0,
      "rgba(125,211,252,0)",
      0.025,
      COLORS[0],
      0.12,
      COLORS[1],
      0.35,
      COLORS[2],
      0.65,
      COLORS[3],
      1,
      COLORS[4],
    ],
  },
};

function Heatmap({ frame }: { frame: ReturnType<typeof forecastFrame> }) {
  const map = useMap().current?.getMap();
  const current = useRef(frame);
  useEffect(() => {
    if (!map) return;
    let pending = 0;
    // Risk layers are restored asynchronously on style changes. Wait for the
    // anchor instead of adding weather above a temporarily incomplete style.
    function sync() {
      pending = 0;
      if (!map?.getLayer(OTHER_ROUTE_LAYER_ID)) return;
      if (!map.getSource(FORECAST_SOURCE))
        map.addSource(FORECAST_SOURCE, {
          type: "geojson",
          data: current.current,
        });
      if (!map.getLayer(HEATMAP)) map.addLayer(layer, OTHER_ROUTE_LAYER_ID);
    }
    const schedule = () => {
      if (!pending) pending = requestAnimationFrame(sync);
    };
    map.on("styledata", schedule);
    sync();
    return () => {
      map.off("styledata", schedule);
      cancelAnimationFrame(pending);
      if (map.getLayer(HEATMAP)) map.removeLayer(HEATMAP);
      if (map.getSource(FORECAST_SOURCE)) map.removeSource(FORECAST_SOURCE);
    };
  }, [map]);
  useEffect(() => {
    if (current.current === frame) return;
    current.current = frame;
    map?.getSource<GeoJSONSource>(FORECAST_SOURCE)?.setData(frame);
  }, [map, frame]);
  return null;
}

export default function WeatherHeatmapLayer() {
  const forecast = useContext(ForecastContext);
  return forecast?.frame ? <Heatmap frame={forecast.frame} /> : null;
}
