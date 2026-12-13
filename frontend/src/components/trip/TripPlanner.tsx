import { ChevronDown, ChevronUp, Waypoints } from "lucide-react";
import type { ComponentProps } from "react";
import type { RouteRequest } from "../../types/route.types";
import TripForm from "./TripForm";
import TripSummary from "./TripSummary";

interface Props extends ComponentProps<typeof TripForm> {
  onToggle: () => void;
  failed: boolean;
  isStale: boolean;
  analyzedRequest?: Readonly<RouteRequest>;
  pendingRequest?: Readonly<RouteRequest>;
}

export default function TripPlanner({
  onToggle,
  failed,
  isStale,
  analyzedRequest,
  pendingRequest,
  ...form
}: Props) {
  const { planner, expanded, isPending } = form;
  const Chevron = expanded ? ChevronUp : ChevronDown;
  return (
    <section aria-labelledby="trip-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="trip-heading"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight text-brand-primary"
        >
          <Waypoints size={20} className="text-brand-hover" aria-hidden />
          Trip planner
        </h2>
        <button
          type="button"
          aria-controls="trip-form"
          aria-expanded={expanded}
          onClick={onToggle}
          className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-brand-hover hover:bg-teal-50"
        >
          {expanded ? "Collapse" : "Edit trip"}
          <Chevron size={16} aria-hidden />
        </button>
      </div>
      {!expanded && (
        <TripSummary
          planner={planner}
          snapshot={pendingRequest ?? (isStale ? undefined : analyzedRequest)}
          status={
            isPending
              ? "Analyzing routes..."
              : isStale
                ? "Edited draft"
                : analyzedRequest
                  ? "Analyzed trip"
                  : "Trip draft"
          }
        />
      )}
      <TripForm {...form} />
      {failed && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-800"
        >
          Analysis failed. Check your connection and trip details, then try
          again.
        </p>
      )}
      <div role="status" className="text-sm empty:hidden">
        {isPending && !analyzedRequest && (
          <span className="sr-only">Analyzing routes...</span>
        )}
        {analyzedRequest && (isPending || isStale) && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950">
            {isPending
              ? "Analyzing routes. Showing the previous analysis."
              : "Trip changed. Results show the previous trip. Analyze again to update them."}
          </p>
        )}
      </div>
    </section>
  );
}
