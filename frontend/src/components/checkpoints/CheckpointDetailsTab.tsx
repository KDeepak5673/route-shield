import type { TruckRoute, Checkpoint } from "../../types/route.types";
import { formatDateTime } from "../../utils/formatters";
import { etaLabels, metric } from "../../utils/routePresentation";
import { assessment } from "../../utils/checkpoints";
export default function CheckpointDetailsTab({
  route,
  point,
}: {
  route: TruckRoute;
  point: Checkpoint;
}) {
  const fields = [
    ["Checkpoint ID", point.id],
    ["Index", metric(point.index)],
    [
      "Type",
      point.type === "CHECKPOINT"
        ? "Intermediate"
        : point.type === "ORIGIN"
          ? "Origin"
          : "Destination",
    ],
    ["Route", route.name],
    ["Route ID", route.id],
    ["Section", point.section_id],
    ["Latitude", Number.isFinite(point.lat) ? point.lat.toFixed(5) : null],
    ["Longitude", Number.isFinite(point.lng) ? point.lng.toFixed(5) : null],
    ["From origin", metric(point.distance_miles, " mi")],
    [
      "Previous segment",
      metric(
        point.segment_distance_meters == null
          ? null
          : point.segment_distance_meters / 1609.344,
        " mi",
      ),
    ],
    ["Sampling interval", metric(route.checkpoint_interval_miles, " mi")],
    ["Estimated arrival", formatDateTime(point.eta)],
    ["ETA method", etaLabels[point.eta_method]],
    ["Weather source", point.weather?.source],
    ["Forecast retrieved", formatDateTime(point.weather?.fetched_at)],
    ["Availability", point.weather?.status.toLowerCase()],
    ["Risk assessment", assessment(point.risk)],
  ];
  return (
    <dl className="divide-y divide-border text-xs">
      {fields.map(([label, value]) => (
        <div className="grid grid-cols-[40%_1fr] gap-2 py-2" key={label}>
          <dt className="text-secondary">{label}</dt>
          <dd className="text-right font-medium">{value || "N/A"}</dd>
        </div>
      ))}
    </dl>
  );
}
