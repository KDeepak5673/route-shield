import type { useTripAnalysis } from "../../hooks/useTripAnalysis";
import { formatDateTime } from "../../utils/formatters";
import { ChevronDown, ChevronUp, Waypoints } from "lucide-react";
import { useEffect, useRef, type ComponentProps } from "react";
import type { RouteRequest } from "../../types/route.types";
import TripForm from "./TripForm";
import TripSummary from "./TripSummary";

interface Props extends ComponentProps<typeof TripForm> {
  onToggle: () => void;
  failure?: ReturnType<typeof useTripAnalysis>["failure"];
  isStale: boolean;
  analyzedRequest?: Readonly<RouteRequest>;
  pendingRequest?: Readonly<RouteRequest>;
}

export default function TripPlanner({
  onToggle,
  failure,
  isStale,
  analyzedRequest,
  pendingRequest,
  ...form
}: Props) {
  const { planner, expanded, isPending } = form;
  const feedback = useRef<HTMLDivElement>(null);
  const failedRequest = failure?.request;
  useEffect(() => {
    // Disabling submit or removing Retry can send focus back to the document.
    // Leave focus alone if the user moved on while waiting.
    const active = document.activeElement;
    if (
      isPending ||
      (active !== document.body &&
        !active?.matches("#trip-form button[type=submit]"))
    )
      return;
    if (failedRequest) feedback.current?.focus();
    else if (analyzedRequest)
      document
        .querySelector<HTMLButtonElement>("#trip-form button[type=submit]")
        ?.focus({ preventScroll: true });
  }, [failedRequest, analyzedRequest, isPending]);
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
      <TripForm
        {...form}
        paused={!!failure?.blockedUntil}
        newAnalysis={!!failure}
      />
      {failure && (
        <div
          role="alert"
          ref={feedback}
          tabIndex={-1}
          className="focus:outline-2 focus:outline-offset-2 focus:outline-brand-hover space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-950"
        >
          <p className="font-semibold">Analysis failed</p>
          <p>{failure.message}</p>
          <p className="text-xs">
            {failure.request.origin.name} &rarr;{" "}
            {failure.request.destination.name} &middot;{" "}
            {formatDateTime(failure.request.departure_time)} &middot;{" "}
            {failure.request.load_weight_lb} lb &middot;{" "}
            {failure.request.checkpoint_interval_miles} mi
          </p>
          {failure.blockedUntil > 0 && (
            <p>
              Requests paused until{" "}
              {new Date(failure.blockedUntil).toLocaleTimeString()} local time.
            </p>
          )}
          {failure.retry && (
            <button
              type="button"
              disabled={!!failure.blockedUntil || isPending}
              className="min-h-11 rounded-lg bg-brand-primary px-3 font-semibold text-white hover:bg-brand-hover"
              onClick={failure.retry}
            >
              Retry submitted trip
            </button>
          )}
        </div>
      )}
      <div role="status" className="text-sm empty:hidden">
        {analyzedRequest && !isPending && !isStale && !failure && (
          <span className="sr-only">Route analysis complete.</span>
        )}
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
