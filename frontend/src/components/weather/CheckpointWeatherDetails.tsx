import {
  Cloud,
  CloudRain,
  Snowflake,
  Thermometer,
  Wind,
  AlertTriangle,
} from "lucide-react";

import type {
  CheckpointWeather,
} from "../../types/weather.types";

import {
  formatDateTime,
  formatWeatherValue,
} from "../../utils/formatters";

import {
  getWeatherDescription,
} from "../../utils/weather";

interface Props {
  weather?: CheckpointWeather;
}

export default function CheckpointWeatherDetails({
  weather,
}: Props) {

  if (
    !weather ||
    weather.status === "UNAVAILABLE"
  ) {
    return (
      <div className="rounded-md bg-slate-100 p-3 text-xs text-slate-600">

        <div className="flex items-center gap-2">
          <AlertTriangle size={16} />
          <span>Weather forecast unavailable</span>
        </div>

        {weather?.reason ===
          "OUTSIDE_FORECAST_HORIZON" && (
          <p className="mt-2">
            Arrival time exceeds the available forecast range.
          </p>
        )}

      </div>
    );
  }

  const metrics = [
    {
      label: "Wind speed",
      value: formatWeatherValue(
        weather.wind_mph,
        "mph",
      ),
      icon: Wind,
    },
    {
      label: "Wind gusts",
      value: formatWeatherValue(
        weather.wind_gusts_mph,
        "mph",
      ),
      icon: Wind,
    },
    {
      label: "Rainfall",
      value: formatWeatherValue(
        weather.rain_in_per_hour,
        "in/hr",
        3,
      ),
      icon: CloudRain,
    },
    {
      label: "Snowfall",
      value: formatWeatherValue(
        weather.snow_in_per_hour,
        "in/hr",
        3,
      ),
      icon: Snowflake,
    },
    {
      label: "Temperature",
      value: formatWeatherValue(
        weather.temperature_f,
        "°F",
      ),
      icon: Thermometer,
    },
  ];

  return (
    <div className="space-y-3 border-t pt-3">

      <div className="flex items-center gap-2">

        <Cloud
          size={20}
          className="text-teal-600"
        />

        <div>

          <p className="text-xs text-slate-500">
            Weather at estimated arrival
          </p>

          <h4 className="text-sm font-semibold">
            {getWeatherDescription(
              weather.weather_code
            )}
          </h4>

        </div>

      </div>

      <div className="grid grid-cols-2 gap-2">

        {metrics.map(
          ({ label, value, icon: Icon }) => (

            <div
              key={label}
              className="rounded-md bg-slate-50 p-2"
            >

              <div className="flex items-center gap-1 text-xs text-slate-500">

                <Icon size={14} />

                {label}

              </div>

              <p className="mt-1 text-sm font-semibold text-slate-900">
                {value}
              </p>

            </div>

          ),
        )}

      </div>

      {weather.status === "PARTIAL" && (
        <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-800">
          Some weather measurements are unavailable.
        </p>
      )}

      {weather.forecast_hour_start &&
        weather.forecast_hour_end && (

          <div className="space-y-1 text-xs text-slate-500">

            <p>Precipitation and gust forecast interval:</p>

            <p>
              {formatDateTime(
                weather.forecast_hour_start
              )}
            </p>

            <p>
              to{" "}
              {formatDateTime(
                weather.forecast_hour_end
              )}
            </p>

          </div>

      )}

      <a
        href="https://open-meteo.com/"
        target="_blank"
        rel="noopener noreferrer"
        className="block text-xs text-teal-700 underline"
      >
        Weather data by Open-Meteo
      </a>

    </div>
  );
}