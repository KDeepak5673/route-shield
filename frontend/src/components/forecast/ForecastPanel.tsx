import type { Forecast, Variable } from "../../types/forecast.types";
import { useState, useContext, useLayoutEffect, useRef } from "react";
import {
  CloudRain,
  Wind,
  Snowflake,
  RefreshCw,
  CloudSun,
  ChevronDown,
} from "lucide-react";
import { ForecastContext } from "../../hooks/useCorridorForecast";
import { COLORS, VARIABLES, WEATHER } from "../../constants/forecast.constants";
import { formatDateTime } from "../../utils/formatters";
import ForecastTimeline from "./ForecastTimeline";

const icons = {
  wind_mph: Wind,
  rain_in_per_hour: CloudRain,
  snow_in_per_hour: Snowflake,
};

export default function ForecastPanel({ previous }: { previous: boolean }) {
  const state = useContext(ForecastContext);
  if (!state?.visible) return null;
  const {
    data,
    isFetching,
    error,
    refresh,
    until,
    variable,
    hour,
    setVariable,
    frame,
    canLoad,
  } = state;
  const metric = WEATHER[variable];
  const coverage = data?.coverage[variable];
  const count = coverage?.valid_counts[hour] ?? 0;
  const valid = data && data.status !== "UNAVAILABLE";
  return (
    <section
      id="forecast-panel"
      tabIndex={0}
      aria-label="Corridor forecast"
      className="min-w-0 shrink-0 overflow-y-auto overscroll-contain border-t border-border bg-surface px-3 py-1 text-xs text-secondary max-h-[32dvh]"
    >
      {previous && (
        <p className="font-medium text-amber-900">
          Showing the previous analyzed corridor.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        {valid ? (
          <fieldset className="flex rounded-lg bg-slate-100 p-0.5">
            <legend className="sr-only">Forecast variable</legend>
            {VARIABLES.map((key) => {
              const Icon = icons[key];
              return (
                <label key={key} className="cursor-pointer">
                  <input
                    type="radio"
                    name="forecast-variable"
                    className="peer sr-only"
                    checked={variable === key}
                    onChange={() => setVariable(key)}
                  />
                  <span className="flex min-h-10 items-center gap-1 rounded-md px-2 font-semibold peer-checked:bg-brand-primary peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-brand-hover peer-focus-visible:outline-offset-2">
                    <Icon size={15} aria-hidden />
                    {WEATHER[key].label}
                  </span>
                </label>
              );
            })}
          </fieldset>
        ) : (
          <h2 className="flex items-center gap-2 py-2 font-semibold text-brand-primary">
            <CloudSun size={18} aria-hidden />
            Corridor forecast
          </h2>
        )}
        {valid && <ForecastTimeline />}
        {canLoad && (
          <button
            type="button"
            aria-label="Refresh forecast"
            title="Refresh forecast"
            aria-disabled={isFetching || !!until}
            onClick={refresh}
            className="aria-disabled:opacity-60 aria-disabled:cursor-not-allowed @2xl:order-last grid min-h-11 min-w-11 place-items-center rounded-lg text-brand-hover hover:bg-teal-50"
          >
            <RefreshCw
              size={17}
              aria-hidden
              className={isFetching ? "motion-safe:animate-spin" : ""}
            />
          </button>
        )}
      </div>
      <div role="status" className="space-y-1 font-medium text-amber-950">
        {!canLoad ? (
          <p>Corridor unavailable. Analyze a trip with valid road geometry.</p>
        ) : isFetching ? (
          <p>{data ? "Refreshing forecast…" : "Loading hourly forecasts…"}</p>
        ) : error ? (
          <p>
            {error} {data && "Showing the last valid forecast."}
          </p>
        ) : null}
        {!!until && (
          <p>
            Requests paused until {new Date(until).toLocaleTimeString()} local
            time.
          </p>
        )}
        {data?.status === "UNAVAILABLE" && (
          <p>Forecast unavailable for this corridor. Refresh later.</p>
        )}
      </div>
      {valid && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <span>
              {data.status === "PARTIAL" && "Partial dataset · "}
              {metric.label} coverage {count}/{data.sample_count} (
              {coverage?.percent[hour]}%)
            </span>
            <span className="inline-flex items-center gap-1">
              Relative weighted intensity · Low{" "}
              <span aria-hidden className="flex overflow-hidden rounded">
                {COLORS.map((color) => (
                  <span
                    key={color}
                    className="h-2.5 w-3"
                    style={{ background: color }}
                  />
                ))}
              </span>{" "}
              High
            </span>
            {!count ? (
              <strong className="text-amber-900">
                {metric.label} unavailable for this hour.
              </strong>
            ) : !frame?.features.length ? (
              <strong>{metric.empty} at reporting samples.</strong>
            ) : null}
          </div>
          <ForecastSamples data={data} variable={variable} hour={hour} />
        </>
      )}
    </section>
  );
}

function ForecastSamples({
  data,
  variable,
  hour,
}: {
  data: Forecast;
  variable: Variable;
  hour: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    if (expanded) details.current?.scrollIntoView?.({ block: "start" });
  }, [expanded]);
  const metric = WEATHER[variable];
  return (
    <details
      ref={details}
      className="group"
      onToggle={(e) => setExpanded(e.currentTarget.open)}
    >
      <summary className="flex min-h-10 items-center gap-1 font-semibold text-brand-hover">
        <ChevronDown aria-hidden size={15} className="group-open:rotate-180" />
        Sample values ({metric.unit}){" "}
        <span className="ml-auto text-right font-normal text-secondary">
          Base {formatDateTime(data.reference_time)}
        </span>
      </summary>
      {expanded && (
        <table className="w-full text-left tabular-nums [overflow-wrap:anywhere]">
          <caption className="pb-2 text-left font-semibold text-brand-primary">
            {metric.label} · {formatDateTime(data.timestamps[hour])}{" "}
            {variable !== "wind_mph" && "· Preceding hour"}
          </caption>
          <thead className="sticky top-0 bg-surface">
            <tr>
              <th scope="col">Latitude</th>
              <th scope="col">Longitude</th>
              <th scope="col" className="text-right">
                {metric.label} ({metric.unit})
              </th>
            </tr>
          </thead>
          <tbody>
            {data.points.map((p) => (
              <tr className="border-t border-border" key={p.id}>
                <td className="py-2">{p.lat.toFixed(5)}</td>
                <td>{p.lng.toFixed(5)}</td>
                <td className="text-right">
                  {p[variable][hour] ?? "Unavailable"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mb-2">
        Relative weighted intensity varies with sample spacing and overlap.
        Values apply only at listed locations. Missing samples contribute no
        weight. Hour zero is a forecast.
      </p>
    </details>
  );
}
