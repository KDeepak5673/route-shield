import { useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { TruckRoute, Checkpoint } from "../../types/route.types";
import { checkpointName, criticalWarning } from "../../utils/checkpoints";
import { formatDateTime } from "../../utils/formatters";
import { metric } from "../../utils/routePresentation";
import CheckpointWeatherDetails from "../weather/CheckpointWeatherDetails";
import CheckpointRiskDetails from "../risk/CheckpointRiskDetails";
import RiskBadge from "../risk/RiskBadge";
import CheckpointPanel from "./CheckpointPanel";
import CheckpointDetailsTab from "./CheckpointDetailsTab";

const desktop = "(min-width: 80rem) and (min-height: 38rem)";
function subscribe(change: () => void) {
  const media = window.matchMedia(desktop);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}
const tabs = ["Weather", "Risk", "Details"] as const;
interface Props {
  point: Checkpoint;
  route: TruckRoute;
  weight?: number;
  stale?: boolean;
  onNavigate: (id: string) => void;
  onClose: () => void;
}
export default function CheckpointInspector({
  point,
  route,
  weight,
  stale,
  onNavigate,
  onClose,
}: Props) {
  const docked = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(desktop).matches,
  );
  const previousButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const [tab, setTab] = useState(0);
  const index = route.checkpoints.findIndex((p) => p.id === point.id);
  const warning = criticalWarning(point.risk);
  const previous = route.checkpoints[index - 1],
    next = route.checkpoints[index + 1];
  const action =
    "inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-brand-hover hover:bg-teal-50 disabled:text-muted disabled:opacity-70";
  return (
    <CheckpointPanel
      docked={docked}
      titleId="inspection-title"
      onDismiss={onClose}
    >
      <header className="max-h-[40%] shrink-0 space-y-1 overflow-auto border-b border-border px-4 py-2 text-xs text-secondary">
        <div className="flex items-center gap-2">
          <h2
            id="inspection-title"
            className="flex-1 text-base font-semibold text-brand-primary"
          >
            {checkpointName(point)}
          </h2>
          <RiskBadge level={point.risk?.level} />
          <button
            type="button"
            className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-slate-100"
            aria-label="Close checkpoint inspector"
            onClick={onClose}
          >
            <X size={18} aria-hidden />
          </button>
        </div>
        <p className="font-medium text-ink">
          {route.name}
          {route.description && " · " + route.description}
        </p>
        <p>
          {metric(point.distance_miles, " mi")} &middot; ETA{" "}
          {formatDateTime(point.eta)}
        </p>
        {warning && <p className="font-semibold text-red-900">{warning}</p>}
        {stale && (
          <p className="font-semibold text-amber-900">
            Trip changed. Showing the previous analysis.
          </p>
        )}
      </header>
      <div
        role="tablist"
        aria-label="Checkpoint information"
        className="grid shrink-0 grid-cols-3 border-b border-border px-2"
      >
        {tabs.map((name, i) => (
          <button
            type="button"
            key={name}
            role="tab"
            id={"inspection-tab-" + i}
            aria-selected={i === tab}
            tabIndex={i === tab ? 0 : -1}
            aria-controls={"inspection-panel-" + i}
            onClick={() => setTab(i)}
            className="min-h-11 border-b-2 border-transparent text-sm font-semibold text-secondary aria-selected:border-brand-hover aria-selected:text-brand-hover"
            onKeyDown={(e) => {
              const target = (
                {
                  ArrowRight: (i + 1) % 3,
                  ArrowLeft: (i + 2) % 3,
                  Home: 0,
                  End: 2,
                } as Record<string, number>
              )[e.key];
              if (target != null) {
                e.preventDefault();
                setTab(target);
                document.getElementById("inspection-tab-" + target)?.focus();
              }
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {tabs.map((name, i) => (
        <div
          key={point.id + name}
          role="tabpanel"
          hidden={tab !== i}
          id={"inspection-panel-" + i}
          aria-labelledby={"inspection-tab-" + i}
          tabIndex={0}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 focus-visible:outline-offset-[-3px]"
        >
          {tab === i &&
            (name === "Weather" ? (
              <CheckpointWeatherDetails weather={point.weather} />
            ) : name === "Risk" ? (
              <CheckpointRiskDetails risk={point.risk} weight={weight} />
            ) : (
              <CheckpointDetailsTab point={point} route={route} />
            ))}
        </div>
      ))}
      <nav
        aria-label="Checkpoint navigation"
        className="flex shrink-0 items-center justify-between border-t border-border px-2 py-1"
      >
        <button
          type="button"
          ref={previousButton}
          disabled={!previous}
          onClick={() => {
            onNavigate(previous.id);
            if (index === 1)
              requestAnimationFrame(() => nextButton.current?.focus());
          }}
          className={action}
        >
          <ChevronLeft size={16} aria-hidden />
          Previous
        </button>
        <span role="status" className="text-xs text-secondary">
          <span className="sr-only">{checkpointName(point)}, </span>
          {index + 1} of {route.checkpoints.length}
        </span>
        <button
          type="button"
          ref={nextButton}
          disabled={!next}
          onClick={() => {
            onNavigate(next.id);
            if (index === route.checkpoints.length - 2)
              requestAnimationFrame(() => previousButton.current?.focus());
          }}
          className={action}
        >
          Next
          <ChevronRight size={16} aria-hidden />
        </button>
      </nav>
    </CheckpointPanel>
  );
}
