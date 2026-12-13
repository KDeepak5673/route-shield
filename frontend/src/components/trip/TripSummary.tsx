import { ArrowRight, CalendarClock, Truck, Milestone } from "lucide-react";
import type {
  LocationField,
  TripPlannerState,
} from "../../hooks/useTripPlanner";
import type { RouteRequest } from "../../types/route.types";
import { formatDateTime } from "../../utils/formatters";

function label(value: LocationField, placeholder: string) {
  if (typeof value !== "string") return value.name;
  return value ? value + " (unselected)" : placeholder;
}

interface Props {
  planner: TripPlannerState;
  snapshot?: Readonly<RouteRequest>;
  status: string;
}
export default function TripSummary({ planner, snapshot, status }: Props) {
  const { origin, destination } = snapshot ?? planner;
  const departure =
    snapshot?.departure_time ??
    (planner.departure ? planner.departure + ":00Z" : null);
  const weight = snapshot?.load_weight_lb ?? planner.weight;
  return (
    <div className="space-y-2 rounded-xl border border-border bg-app-background p-3 text-xs text-secondary">
      <p className="font-semibold text-brand-hover">{status}</p>
      <div className="flex items-center gap-2 text-sm font-semibold text-ink">
        <span>{label(origin, "Choose origin")}</span>
        <ArrowRight className="shrink-0 text-muted" size={15} aria-label="to" />
        <span>{label(destination, "Choose destination")}</span>
      </div>
      <p className="flex items-center gap-2">
        <CalendarClock size={14} aria-hidden />
        {departure ? formatDateTime(departure) : "Choose departure"}
      </p>
      <p className="flex flex-wrap items-center gap-2">
        <Truck size={14} aria-hidden />
        {weight === "" ? "Enter weight" : weight + " lb"}
        <Milestone size={14} aria-hidden />
        {snapshot?.checkpoint_interval_miles ?? planner.interval} mi checkpoints
      </p>
    </div>
  );
}
