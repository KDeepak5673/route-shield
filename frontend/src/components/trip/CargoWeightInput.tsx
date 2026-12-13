import { Truck } from "lucide-react";
import { useId } from "react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}
export default function CargoWeightInput({ value, onChange, error }: Props) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="trip-label">
        Cargo weight <span className="sr-only">in pounds</span>
      </label>
      <div className="trip-control">
        <Truck size={17} aria-hidden className="ml-3 shrink-0 text-muted" />
        <input
          id={id}
          required
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={!!error}
          aria-describedby={id + "-detail"}
        />
        <span className="mr-3 text-sm font-semibold text-secondary" aria-hidden>
          lb
        </span>
      </div>
      <p
        id={id + "-detail"}
        className={error ? "trip-error" : "text-xs text-secondary"}
      >
        {error || "Cargo weight affects the wind risk assessment."}
      </p>
    </div>
  );
}
