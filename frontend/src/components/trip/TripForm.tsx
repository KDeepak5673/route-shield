import { useLayoutEffect, useRef, type FormEvent } from "react";
import { LoaderCircle, Route } from "lucide-react";
import type { RouteRequest } from "../../types/route.types";
import type { TripPlannerState } from "../../hooks/useTripPlanner";
import LocationFields from "./LocationFields";
import DepartureInput from "./DepartureInput";
import CargoWeightInput from "./CargoWeightInput";
import CheckpointInterval from "./CheckpointInterval";

interface Props {
  paused?: boolean;
  newAnalysis?: boolean;
  planner: TripPlannerState;
  expanded: boolean;
  isPending: boolean;
  onAnalyze: (request: RouteRequest) => void;
}

export default function TripForm({
  paused,
  newAnalysis,
  planner,
  expanded,
  isPending,
  onAnalyze,
}: Props) {
  const form = useRef<HTMLFormElement>(null);
  const focusInvalid = useRef(false);
  const { errors } = planner;
  const count = Object.keys(errors).length;
  useLayoutEffect(() => {
    if (focusInvalid.current) {
      focusInvalid.current = false;
      form.current
        ?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
        ?.focus();
    }
  }, [errors]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (isPending || paused) return;
    const request = planner.buildRequest();
    if (request) onAnalyze(request);
    else focusInvalid.current = true;
  }

  return (
    <form
      id="trip-form"
      ref={form}
      noValidate
      hidden={!expanded}
      onSubmit={submit}
      aria-busy={isPending}
    >
      <fieldset disabled={isPending} className="min-w-0 space-y-4 text-sm">
        {count > 1 && (
          <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-red-800">
            Correct the {count} highlighted fields before analyzing routes.
          </p>
        )}
        <LocationFields planner={planner} />
        <DepartureInput
          value={planner.departure}
          onChange={planner.setDeparture}
          error={errors.departure}
        />
        <CargoWeightInput
          value={planner.weight}
          onChange={planner.setWeight}
          error={errors.weight}
        />
        <CheckpointInterval
          value={planner.interval}
          onChange={planner.setInterval}
          error={errors.interval}
        />
        <button
          type="submit"
          disabled={isPending || paused}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-hover px-3 py-2.5 text-base font-semibold text-white shadow-sm hover:bg-teal-800"
        >
          {isPending ? (
            <LoaderCircle className="animate-spin" size={18} aria-hidden />
          ) : (
            <Route size={18} aria-hidden />
          )}
          {isPending
            ? "Analyzing routes..."
            : newAnalysis
              ? "Analyze current draft"
              : "Analyze routes"}
        </button>
      </fieldset>
    </form>
  );
}
