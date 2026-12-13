import { CalendarClock } from "lucide-react";
import { useId } from "react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}
export default function DepartureInput({ value, onChange, error }: Props) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="trip-label">
        Departure{" "}
        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-secondary">
          UTC
        </span>
      </label>
      <div className="trip-control">
        <CalendarClock
          size={17}
          aria-hidden
          className="ml-3 shrink-0 text-muted"
        />
        <input
          id={id}
          required
          type="datetime-local"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={!!error}
          aria-describedby={id + "-detail"}
        />
      </div>
      <p
        id={id + "-detail"}
        className={error ? "trip-error" : "text-xs text-secondary"}
      >
        {error ||
          (value
            ? value.replace("T", " ") + " UTC"
            : "Choose a future departure in UTC.")}
      </p>
    </div>
  );
}
