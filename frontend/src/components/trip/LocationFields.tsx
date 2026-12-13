import { ArrowDownUp } from "lucide-react";
import type { TripPlannerState } from "../../hooks/useTripPlanner";
import LocationAutocomplete from "./LocationAutocomplete";

export default function LocationFields({
  planner,
}: {
  planner: TripPlannerState;
}) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="absolute bottom-6 left-5 top-12 border-l border-dashed border-slate-400"
      />
      <LocationAutocomplete
        label="Origin"
        placeholder="City or street address"
        value={planner.origin}
        onChange={planner.setOrigin}
        error={planner.errors.origin}
      />
      <div className="relative h-4">
        <button
          type="button"
          aria-label="Swap origin and destination"
          title="Swap origin and destination"
          onClick={planner.swapLocations}
          className="absolute right-0 top-0 z-10 grid size-10 place-items-center rounded-full border border-border bg-surface text-brand-hover shadow-sm hover:bg-teal-50"
        >
          <ArrowDownUp size={17} aria-hidden />
        </button>
      </div>
      <LocationAutocomplete
        label="Destination"
        placeholder="City or street address"
        value={planner.destination}
        onChange={planner.setDestination}
        error={planner.errors.destination}
      />
    </div>
  );
}
