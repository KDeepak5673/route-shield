import { useState, type ComponentProps, type ReactNode } from "react";

import { metric } from "../../utils/routePresentation";
import { formatDuration } from "../../utils/formatters";
import MapView from "./MapView";
import CheckpointInspector from "../checkpoints/CheckpointInspector";
import RiskLegend from "./RiskLegend";
import RiskBadge from "../risk/RiskBadge";
import { CloudSun } from "lucide-react";

import { DEFAULT_LAYERS } from "../../constants/map.constants";
interface Props extends Omit<
  ComponentProps<typeof MapView>,
  "layers" | "onLayers"
> {
  analyzedWeight?: number;
  stale?: boolean;
  recommendedId?: string;
  riskAnalyzed?: boolean;
  forecastPanel?: ReactNode;
}

export default function MapWorkspace({
  recommendedId,
  riskAnalyzed,
  forecastPanel,
  analyzedWeight,
  stale,
  ...props
}: Props) {
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const selectedRoute = props.routes.find(
    (route) => route.id === props.selectedRouteId,
  );
  return (
    <section
      aria-label="Route map"
      tabIndex={-1}
      id="map-workspace"
      className="flex h-full min-h-0 min-w-0 flex-col bg-app-background"
    >
      <div className="flex min-h-0 min-w-0 flex-1">
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden [container-type:size]">
          <div className="absolute inset-0">
            <MapView {...props} layers={layers} onLayers={setLayers} />
          </div>
        </div>
        {props.inspecting && props.selectedCheckpoint && selectedRoute && (
          <CheckpointInspector
            point={props.selectedCheckpoint}
            route={selectedRoute}
            weight={analyzedWeight}
            stale={stale}
            onNavigate={(id) =>
              props.onCheckpointSelect(selectedRoute.id, id, true)
            }
            onClose={() => {
              props.onCheckpointSelect(
                selectedRoute.id,
                props.selectedCheckpoint!.id,
              );
              requestAnimationFrame(() =>
                (
                  document.getElementById("checkpoint-preview-action") ??
                  document.getElementById("map-workspace")
                )?.focus({ preventScroll: true }),
              );
            }}
          />
        )}
      </div>
      {/* The independent forecast timeline will reserve space below the map. */}
      {forecastPanel}
      <footer className="relative weather-credit flex shrink-0 flex-wrap items-center justify-between gap-x-4 border-t border-border bg-surface px-3 text-xs text-secondary">
        {selectedRoute && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                {selectedRoute.name}
              </span>

              {selectedRoute.id === recommendedId && (
                <span className="rounded-md bg-brand-primary px-2 py-1 text-xs font-semibold text-white">
                  Recommended
                </span>
              )}

              {selectedRoute.recommendation &&
                !selectedRoute.recommendation.eligible && (
                  <span className="rounded-md bg-red-100 px-2 py-1 text-xs font-semibold text-red-900">
                    Excluded
                  </span>
                )}

              {selectedRoute.risk_summary && (
                <RiskBadge level={selectedRoute.risk_summary.max_risk} />
              )}
            </div>

            <p className="text-xs text-secondary">
              {metric(selectedRoute.distance_miles, " mi")}
              {" \u00b7 "}
              {formatDuration(selectedRoute.duration_seconds)}
            </p>
          </div>
        )}

        {riskAnalyzed && (
          <RiskLegend
            expanded={layers.legend}
            onToggle={() => setLayers({ ...layers, legend: !layers.legend })}
          />
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <CloudSun size={14} aria-hidden />
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="py-1.5 underline underline-offset-2 hover:text-brand-hover"
          >
            Weather data by Open-Meteo
          </a>
        </div>
      </footer>
    </section>
  );
}
