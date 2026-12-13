import { useId } from "react";
import type { RouteRequest } from "../../types/route.types";
type Interval = RouteRequest["checkpoint_interval_miles"];
const hints = {
  10: "Closer checkpoints for more detailed weather sampling.",
  25: "Balanced spacing for weather checks along the route.",
  50: "Fewer checkpoints with less detail between stops.",
};
interface Props {
  value: Interval;
  onChange: (value: Interval) => void;
  error?: string;
}
export default function CheckpointInterval({ value, onChange, error }: Props) {
  const id = useId();
  return (
    <fieldset className="min-w-0" aria-describedby={id}>
      <legend className="trip-label mb-1.5">Checkpoint interval</legend>
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-slate-100 p-1">
        {([10, 25, 50] as const).map((miles) => (
          <label key={miles} className="relative">
            <input
              type="radio"
              name="interval"
              className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
              value={miles}
              checked={value === miles}
              onChange={() => onChange(miles)}
              aria-invalid={!!error}
              aria-describedby={id}
            />
            <span className="grid min-h-11 place-items-center rounded-lg font-medium text-secondary peer-hover:bg-white peer-checked:bg-brand-primary peer-checked:text-white peer-checked:peer-hover:bg-brand-primary peer-focus-visible:ring-2 peer-focus-visible:ring-brand-hover peer-focus-visible:ring-offset-2">
              {miles} mi
            </span>
          </label>
        ))}
      </div>
      <p
        id={id}
        className={
          "mt-1.5 " + (error ? "trip-error" : "text-xs text-secondary")
        }
      >
        {error || hints[value]}
      </p>
    </fieldset>
  );
}
