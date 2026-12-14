import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { Columns2, Map, X } from "lucide-react";
import type { SuccessfulAnalysis } from "../../hooks/useTripAnalysis";
import { formatDateTime } from "../../utils/formatters";
import { criteria, metric } from "../../utils/routePresentation";
import type RouteComparison from "./RouteComparison";
import DeferredTable from "../layout/DeferredTable";

const loadTable = () => import("./RouteComparison");
import RecommendationTradeoffs from "./RecommendationTradeoffs";

interface Props extends ComponentProps<typeof RouteComparison> {
  request: SuccessfulAnalysis["request"];
  status?: string;
  onDismiss: () => void;
  showMap: () => void;
}

export default function RouteComparisonDialog({
  request,
  status,
  onDismiss,
  showMap,
  ...table
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const { routes, trip, recommendedId, selectedRouteId } = table;
  const selected = routes.find((route) => route.id === selectedRouteId);
  const preferred = routes.find((route) => route.id === recommendedId);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    // A nested native modal joins the top layer above the planning drawer.
    dialog.showModal();
    dialog.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (
        opener instanceof HTMLElement &&
        opener.isConnected &&
        !opener.closest("[hidden],dialog:not([open]),[inert]")
      )
        opener.focus({ preventScroll: true });
    };
  }, []);

  function viewMap() {
    onDismiss();
    showMap();
    // Wait until both modal cleanups have restored their opener focus.
    requestAnimationFrame(() =>
      document.getElementById("map-workspace")?.focus({ preventScroll: true }),
    );
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="comparison-title"
      className="comparison-dialog m-auto overflow-hidden bg-surface text-ink shadow-xl backdrop:bg-brand-primary/60 sm:rounded-2xl"
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        onDismiss();
      }}
      onKeyDown={(event) => {
        if (event.key === "Tab") {
          const first = event.currentTarget.querySelector("header button");
          const last = event.currentTarget.querySelector(
            "footer button:enabled",
          );
          if (
            first instanceof HTMLButtonElement &&
            last instanceof HTMLButtonElement &&
            event.target === (event.shiftKey ? first : last)
          ) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus({ preventScroll: true });
          }
        }
        if (event.key === "Escape") {
          event.stopPropagation();
          event.preventDefault();
          onDismiss();
        }
      }}
    >
      <div className="flex h-full min-h-0 flex-col text-sm tabular-nums [overflow-wrap:anywhere]">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-1 sm:px-5 sm:py-2">
          <h2
            id="comparison-title"
            className="flex items-center gap-2 text-lg font-semibold tracking-tight text-brand-primary"
          >
            <Columns2 size={19} aria-hidden />
            Compare routes
          </h2>
          <button
            type="button"
            aria-label="Close comparison"
            className="grid size-11 place-items-center rounded-lg hover:bg-slate-100"
            onClick={onDismiss}
          >
            <X size={20} aria-hidden />
          </button>
        </header>
        <div
          role="region"
          aria-label="Route comparison metrics"
          tabIndex={0}
          className="comparison-scroll min-h-0 flex-1 overflow-auto overscroll-contain focus-visible:outline-offset-[-3px]"
        >
          <div className="sticky left-0 space-y-1.5 px-3 py-3 text-xs text-secondary sm:px-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="text-sm font-semibold text-brand-primary">
                {request.origin.name} &rarr; {request.destination.name}
              </h3>
              <p>
                {routes.length} {routes.length === 1 ? "route" : "routes"}{" "}
                &middot; {trip?.eligible_route_count ?? "N/A"} eligible &middot;{" "}
                {trip?.excluded_route_count ?? "N/A"} excluded
              </p>
            </div>
            <p>
              {formatDateTime(request.departure_time)} &middot;{" "}
              {metric(request.load_weight_lb, " lb")} &middot;{" "}
              {metric(request.checkpoint_interval_miles, " mi checkpoints")}
            </p>
            {status && (
              <p role="status" className="font-semibold text-amber-900">
                {status}
              </p>
            )}
            {preferred && trip ? (
              <details className="rounded-lg border border-border bg-app-background px-3">
                <summary className="cursor-pointer py-3 font-semibold text-brand-primary">
                  Why {preferred.name} is recommended &middot;{" "}
                  {(trip.deciding_criterion &&
                    criteria[trip.deciding_criterion]) ||
                    "Criterion unavailable"}
                </summary>
                <div className="space-y-2 pb-3 leading-relaxed">
                  <p>{trip.explanation || "Explanation unavailable."}</p>
                  {routes.length > 1 && (
                    <RecommendationTradeoffs
                      recommendation={trip}
                      routes={routes}
                    />
                  )}
                </div>
              </details>
            ) : (
              <p className="font-semibold text-amber-900">
                {trip?.status === "NO_ELIGIBLE_ROUTE"
                  ? "No eligible route"
                  : "Recommendation unavailable"}{" "}
                {trip?.explanation}
              </p>
            )}
            {routes.length === 1 && (
              <p>Only one route was returned. No alternatives to compare.</p>
            )}
            <p>
              Ranking follows the order shown. Each criterion takes priority
              over the next.
            </p>
          </div>
          <DeferredTable
            label="route comparison"
            load={loadTable}
            tableProps={table}
          />
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 py-2 sm:px-5">
          <p className="min-w-0 truncate text-xs text-secondary">
            Selected &middot;{" "}
            <strong className="text-ink">{selected?.name ?? "None"}</strong>
          </p>
          <button
            type="button"
            disabled={!selected}
            onClick={viewMap}
            className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-brand-primary px-4 font-semibold text-white hover:bg-brand-hover"
          >
            <Map size={16} aria-hidden />
            View on map
          </button>
        </footer>
      </div>
    </dialog>
  );
}
