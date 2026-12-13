import {
  RISK_CONFIG,
  RISK_LEVELS,
} from "../../constants/risk.constants";

import type {
  RouteRiskSummary,
} from "../../types/risk.types";

interface Props {
  summary: RouteRiskSummary;
}

export default function RiskDistributionBar({
  summary,
}: Props) {
  return (
    <div className="space-y-2">
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
        aria-label="Route distance by weather risk"
      >
        {RISK_LEVELS.map((level) => {
          const percentage =
            summary.risk_distribution[level];

          if (percentage <= 0) return null;

          return (
            <div
              key={level}
              className="h-full"
              style={{
                width: `${percentage}%`,
                backgroundColor: RISK_CONFIG[level].color,
              }}
              title={`${RISK_CONFIG[level].label}: ${percentage.toFixed(1)}%`}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        {RISK_LEVELS.map((level) => (
          <div
            key={level}
            className="flex items-center gap-1.5 text-xs"
          >
            <span
              className="h-2 w-2 shrink-0 rounded-sm"
              style={{
                backgroundColor: RISK_CONFIG[level].color,
              }}
            />

            <span className="text-slate-600">
              {RISK_CONFIG[level].label}
            </span>

            <span className="ml-auto font-medium">
              {summary.distance_miles_by_risk[level].toFixed(1)} mi
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

