import { PanelLeftClose, PanelLeftOpen, ShieldCheck } from "lucide-react";
import type { Ref } from "react";

interface Props {
  desktop: boolean;
  expanded: boolean;
  onToggle: () => void;
  buttonRef: Ref<HTMLButtonElement>;
}

export default function AppHeader({
  desktop,
  expanded,
  onToggle,
  buttonRef,
}: Props) {
  const Toggle = expanded ? PanelLeftClose : PanelLeftOpen;
  return (
    <header className="flex h-14 items-center justify-between gap-2 bg-brand-primary px-3 text-white lg:h-16 lg:px-5">
      <div className="flex items-center gap-2.5">
        <ShieldCheck size={32} className="shrink-0 text-teal-300" aria-hidden />
        <div>
          <h1 className="text-lg font-semibold leading-tight tracking-tight lg:text-xl">
            RouteShield
          </h1>
          <p className="text-[11px] text-slate-300 lg:text-xs">
            Weather-Aware Truck Routing
          </p>
        </div>
      </div>
      <button
        type="button"
        ref={buttonRef}
        aria-expanded={expanded}
        aria-controls="planning-panel"
        aria-haspopup={desktop ? undefined : "dialog"}
        aria-label={(expanded ? "Hide" : "Open") + " trip planner and results"}
        onClick={onToggle}
        className="flex min-h-11 items-center gap-2 rounded-lg border border-white/25 px-3 text-sm font-medium hover:bg-white/10"
      >
        <Toggle size={18} aria-hidden />
        <span className="hidden sm:inline">
          {expanded ? "Hide" : "Open"} planner
        </span>
        <span className="sm:hidden">Trip</span>
      </button>
    </header>
  );
}
