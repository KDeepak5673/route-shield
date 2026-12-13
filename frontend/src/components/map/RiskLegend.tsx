import { RISK_CONFIG, RISK_LEVELS } from "../../constants/risk.constants";

export default function RiskLegend({
  expanded,
  onToggle,
}: {
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 py-1">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="risk-key"
        className="min-h-9 font-semibold text-brand-hover underline underline-offset-2"
        onClick={onToggle}
      >
        {expanded ? "Hide legend" : "Show legend"}
      </button>

      <div
        id="risk-key"
        hidden={!expanded}
        className="grid grid-cols-3 gap-x-3 gap-y-1 sm:flex sm:flex-wrap"
      >
        {RISK_LEVELS.map((level) => (
          <div
            key={level}
            className="flex items-center gap-1 text-xs text-slate-600"
          >
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{
                backgroundColor: RISK_CONFIG[level].color,
              }}
            />

            {RISK_CONFIG[level].label}
          </div>
        ))}
      </div>
    </div>
  );
}
