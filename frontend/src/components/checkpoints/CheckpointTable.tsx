import type { TruckRoute } from "../../types/route.types";
import { formatDateTime, formatWeatherValue } from "../../utils/formatters";
import RiskBadge from "../risk/RiskBadge";

interface Props {
  route: TruckRoute;
  selectedCheckpointId?: string;
  onInspect: (routeId: string, checkpointId: string) => void;
}

export default function CheckpointTable({
  route,
  selectedCheckpointId,
  onInspect,
}: Props) {
  return (
    <div
      role="region"
      aria-label="Checkpoint measurements"
      tabIndex={0}
      className="max-h-[65dvh] min-h-0 min-w-0 max-w-full overflow-auto overscroll-contain scroll-pt-12 border-t border-border focus-visible:outline-offset-[-3px]"
    >
      <table
        aria-label={route.name + " checkpoints"}
        className="w-full whitespace-nowrap text-left text-xs"
      >
        <thead className="sticky top-0 z-10 bg-slate-100">
          <tr>
            {[
              "Point",
              "Miles",
              "ETA (UTC)",
              "Wind (mph)",
              "Rain (in/hr)",
              "Snow (in/hr)",
              "Risk",
              "Weather availability",
            ].map((label) => (
              <th
                key={label}
                scope="col"
                className="p-2 first:sticky first:left-0 first:bg-slate-100"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {route.checkpoints.map((point) => {
            const name =
              point.type === "ORIGIN"
                ? "Origin"
                : point.type === "DESTINATION"
                  ? "Destination"
                  : "CP " + point.index;
            const weather =
              point.weather?.status === "UNAVAILABLE"
                ? undefined
                : point.weather;
            const selected = selectedCheckpointId === point.id;
            return (
              <tr
                key={point.id}
                className={
                  "border-t border-slate-200 [&>td]:p-2 " +
                  (selected ? "bg-teal-50" : "")
                }
              >
                <th scope="row" className="sticky left-0 bg-white p-1">
                  <button
                    type="button"
                    aria-label={"Inspect " + name}
                    aria-current={selected}
                    className="min-h-11 rounded-md px-3 font-semibold text-brand-hover underline aria-[current=true]:bg-teal-100"
                    onClick={() => onInspect(route.id, point.id)}
                  >
                    {name}
                  </button>
                </th>
                <td>{point.distance_miles ?? "N/A"}</td>
                <td>{formatDateTime(point.eta)}</td>
                <td>{formatWeatherValue(weather?.wind_mph, "")}</td>
                <td>{formatWeatherValue(weather?.rain_in_per_hour, "", 3)}</td>
                <td>{formatWeatherValue(weather?.snow_in_per_hour, "", 3)}</td>
                <td>
                  <RiskBadge level={point.risk?.level ?? "UNKNOWN"} />
                </td>
                <td className="capitalize">
                  {point.weather?.status.toLowerCase() ?? "unavailable"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
