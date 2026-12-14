import { useContext } from "react";
import { SkipBack, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { ForecastContext } from "../../hooks/useCorridorForecast";
import { formatDateTime } from "../../utils/formatters";
import { HOURS } from "../../constants/forecast.constants";
const control =
  "inline-flex min-h-11 min-w-10 items-center justify-center rounded-lg hover:bg-slate-100 disabled:text-muted";
export default function ForecastTimeline() {
  const state = useContext(ForecastContext);
  if (!state?.data) return null;
  const { hour, playing, seek, togglePlay, isFetching, data, variable } = state;
  const label = "+" + hour + "h · " + formatDateTime(data.timestamps[hour]);
  return (
    <div className="order-last flex w-full min-w-0 flex-wrap items-center gap-x-2 text-brand-primary @2xl:flex-1 @2xl:order-none">
      <div className="flex flex-1 items-center justify-between gap-1">
        <div className="flex">
          <button
            type="button"
            aria-label="Reset forecast hour"
            title="Reset forecast hour"
            className={control}
            disabled={!hour && !playing}
            onClick={() => seek(0)}
          >
            <SkipBack size={15} />
          </button>
          <button
            type="button"
            aria-label="Previous hour"
            className={control}
            disabled={!hour}
            onClick={() => seek(hour - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label={playing ? "Pause forecast" : "Play forecast"}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-brand-hover text-white hover:bg-teal-800"
            disabled={isFetching}
            onClick={togglePlay}
          >
            {playing ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button
            type="button"
            aria-label="Next hour"
            className={control}
            disabled={hour === HOURS}
            onClick={() => seek(hour + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="min-w-28 text-right font-semibold tabular-nums">
          {label}
          {variable !== "wind_mph" && (
            <span className="block font-normal">Preceding hour</span>
          )}
        </div>
      </div>
      <div className="min-w-48 flex-1 px-1">
        <input
          aria-label="Forecast hour"
          aria-valuetext={label}
          className="block h-7 w-full cursor-pointer accent-brand-hover"
          type="range"
          min={0}
          max={HOURS}
          step={1}
          value={hour}
          onChange={(e) => seek(e.target.valueAsNumber)}
        />
        <div aria-hidden className="flex justify-between text-secondary">
          {[0, 12, 24, 36, 48].map((n) => (
            <span key={n}>{n}h</span>
          ))}
        </div>
      </div>
    </div>
  );
}
