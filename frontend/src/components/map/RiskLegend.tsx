import {
  RISK_CONFIG,
  RISK_LEVELS,
} from "../../constants/risk.constants";

export default function RiskLegend() {
  return (
    <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <h3 className="mb-2 text-xs font-semibold text-slate-800">
        Weather Risk
      </h3>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        {RISK_LEVELS.map((level) => (
          <div
            key={level}
            className="flex items-center gap-2 text-xs text-slate-600"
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