import {
  Cloud,
  CloudRain,
  Snowflake,
  Thermometer,
  Wind,
  WindArrowDown,
} from "lucide-react";
import type { CheckpointWeather } from "../../types/weather.types";
import { formatDateTime, formatWeatherValue } from "../../utils/formatters";
import { getWeatherDescription } from "../../utils/weather";
import { missingFields } from "../../utils/checkpoints";

export default function CheckpointWeatherDetails({
  weather,
}: {
  weather?: CheckpointWeather;
}) {
  // These fields come from the ETA sample, independent of any map forecast time.
  const sample = weather?.status === "UNAVAILABLE" ? undefined : weather;
  const metrics = [
    {
      label: "Temperature",
      value: formatWeatherValue(sample?.temperature_f, "°F"),
      icon: Thermometer,
    },
    {
      label: "Wind speed",
      value: formatWeatherValue(sample?.wind_mph, "mph"),
      icon: Wind,
    },
    {
      label: "Wind gusts",
      value: formatWeatherValue(sample?.wind_gusts_mph, "mph"),
      icon: WindArrowDown,
    },
    {
      label: "Rainfall",
      value: formatWeatherValue(sample?.rain_in_per_hour, "in/hr", 3),
      icon: CloudRain,
    },
    {
      label: "Snowfall",
      value: formatWeatherValue(sample?.snow_in_per_hour, "in/hr", 3),
      icon: Snowflake,
    },
  ];
  return (
    <div className="space-y-3 text-xs text-secondary">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-semibold text-brand-primary">
          Forecast at estimated arrival
        </h3>
        <span className="capitalize">
          {weather?.status.toLowerCase() ?? "unavailable"}
        </span>
      </div>
      {!sample || sample.status === "PARTIAL" ? (
        <div className="rounded-lg bg-amber-50 p-2 text-amber-950">
          <p>
            {!sample
              ? "Weather forecast unavailable"
              : "Some measurements are unavailable."}
          </p>
          {weather?.reason && (
            <p>
              {weather.reason === "OUTSIDE_FORECAST_HORIZON"
                ? "Arrival time exceeds the available forecast range."
                : weather.reason.replaceAll("_", " ")}
            </p>
          )}
        </div>
      ) : null}
      {weather?.missing_fields?.length ? (
        <p>
          Missing measurements &middot; {missingFields(weather.missing_fields)}
        </p>
      ) : null}
      <dl className="grid grid-cols-2 gap-2">
        {[
          {
            label: "Condition",
            value:
              sample?.weather_code == null
                ? "N/A"
                : getWeatherDescription(sample.weather_code),
            icon: Cloud,
          },
          ...metrics,
        ].map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-lg border border-border bg-app-background p-2.5"
          >
            <dt className="flex items-center gap-1.5">
              <Icon size={15} aria-hidden className="text-brand-hover" />
              {label}
            </dt>
            <dd className="mt-1 text-sm font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <dl className="space-y-2 leading-relaxed [&_dt]:font-medium [&_dd]:text-ink">
        <div>
          <dt>Forecast sample</dt>
          <dd>{formatDateTime(weather?.forecast_time)}</dd>
        </div>
        {weather?.forecast_hour_start && weather.forecast_hour_end && (
          <div>
            <dt>Precipitation and gust interval</dt>
            <dd>
              {formatDateTime(weather.forecast_hour_start)}
              <br />
              to {formatDateTime(weather.forecast_hour_end)}
            </dd>
          </div>
        )}
        <div>
          <dt>Forecast retrieved</dt>
          <dd>{formatDateTime(weather?.fetched_at)}</dd>
        </div>
      </dl>
      <a
        href="https://open-meteo.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block py-2 font-medium text-brand-hover underline"
      >
        Weather data by Open-Meteo
      </a>
    </div>
  );
}
