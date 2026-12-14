import { ForecastContext } from "../../hooks/useCorridorForecast";
import { CloudSun } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import {
  Layers,
  Maximize,
  Minimize,
  Scan,
  ScanLine,
  RotateCcw,
} from "lucide-react";
import { DEFAULT_LAYERS, type MapLayers } from "../../constants/map.constants";

export interface LayerProps {
  layers: MapLayers;
  onLayers: (layers: MapLayers) => void;
}
interface Props extends LayerProps {
  fitAll?: () => void;
  fitSelected?: () => void;
}

const button =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold hover:bg-slate-100 disabled:text-muted disabled:opacity-60";
export default function MapToolbar({
  fitAll,
  fitSelected,
  layers,
  onLayers,
}: Props) {
  const forecast = useContext(ForecastContext);
  const [open, setOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [denied, setDenied] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function change() {
      setFullscreen(document.fullscreenElement?.id === "map-workspace");
      setDenied(false);
    }
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: Event) {
      if (
        event.target instanceof Node &&
        !panel.current?.contains(event.target) &&
        !trigger.current?.contains(event.target)
      )
        setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.getElementById("map-workspace")?.requestFullscreen();
    } catch {
      setDenied(true);
    }
  }
  const fullLabel = fullscreen ? "Exit fullscreen" : "Enter fullscreen";
  return (
    <div
      role="group"
      aria-label="Map controls"
      className="relative z-10 flex shrink-0 items-center gap-1 border-b border-border bg-surface px-2 text-brand-primary shadow-sm"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        className={button}
        aria-label="Fit all routes"
        title="Fit all routes"
        disabled={!fitAll}
        onClick={fitAll}
      >
        <Scan size={18} aria-hidden />
        <span className="hidden @[35rem]:inline">Fit all</span>
      </button>
      <button
        type="button"
        className={button}
        aria-label="Fit selected route"
        title="Fit selected route"
        disabled={!fitSelected}
        onClick={fitSelected}
      >
        <ScanLine size={18} aria-hidden />
        <span className="hidden @[35rem]:inline">Fit selected</span>
      </button>

      {forecast && (
        <button
          type="button"
          aria-label="Weather forecast"
          title={
            forecast.hasTrip
              ? "Weather forecast"
              : "Analyze a trip to enable the forecast"
          }
          disabled={!forecast.hasTrip}
          aria-pressed={forecast.visible}
          onClick={forecast.toggle}
          className={
            button +
            " ml-auto aria-pressed:bg-brand-primary aria-pressed:text-white aria-pressed:hover:bg-slate-800"
          }
        >
          <CloudSun size={18} aria-hidden />
          Forecast
        </button>
      )}
      <button
        type="button"
        ref={trigger}
        aria-expanded={open}
        aria-controls="map-layers"
        onClick={() => setOpen(!open)}
        className={
          button + " aria-expanded:bg-teal-50 aria-expanded:text-brand-hover"
        }
      >
        <Layers size={17} aria-hidden />
        Layers
      </button>
      <div
        id="map-layers"
        hidden={!open}
        ref={panel}
        className="absolute right-16 top-full mt-1 max-h-[min(65dvh,calc(100cqh-5rem))] w-64 max-w-[calc(100%-4.5rem)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface p-2 text-sm shadow-lg"
      >
        {(
          [
            ["checkpoints", "Weather checkpoints"],
            ["alternatives", "Alternative routes"],
            ["legend", "Risk legend"],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 hover:bg-slate-50"
          >
            <input
              type="checkbox"
              checked={layers[key]}
              className="size-4 accent-brand-hover"
              onChange={(e) => onLayers({ ...layers, [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
        <button
          type="button"
          className={button + " w-full border-t border-border text-brand-hover"}
          onClick={() => {
            onLayers(DEFAULT_LAYERS);
            if (forecast?.visible) forecast.toggle();
          }}
        >
          <RotateCcw size={15} aria-hidden />
          Reset layer visibility
        </button>
      </div>
      {document.fullscreenEnabled && (
        <button
          type="button"
          className={button}
          aria-label={fullLabel}
          title={fullLabel}
          onClick={toggleFullscreen}
        >
          {fullscreen ? (
            <Minimize size={18} aria-hidden />
          ) : (
            <Maximize size={18} aria-hidden />
          )}
        </button>
      )}
      {denied && (
        <button
          type="button"
          className="absolute right-2 top-full rounded-lg bg-surface p-3 text-xs shadow"
          onClick={() => setDenied(false)}
        >
          Fullscreen unavailable. Dismiss
        </button>
      )}
    </div>
  );
}
