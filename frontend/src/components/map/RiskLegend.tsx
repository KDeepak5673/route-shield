import { RISK_CONFIG, RISK_LEVELS } from "../../constants/risk.constants";

export default function RiskLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 py-1">
      <h3 className="sr-only">Weather Risk</h3>

      <div className="grid grid-cols-3 gap-x-3 gap-y-1 sm:flex sm:flex-wrap">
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
