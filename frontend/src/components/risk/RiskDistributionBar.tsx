import { RISK_CONFIG, RISK_LEVELS } from "../../constants/risk.constants";
import type { RouteRiskSummary } from "../../types/risk.types";
import { metric } from "../../utils/routePresentation";

export default function RiskDistributionBar({
  summary,
}: {
  summary?: RouteRiskSummary;
}) {
  const distribution = summary?.risk_distribution;
  if (
    !distribution ||
    !RISK_LEVELS.every(
      (level) =>
        Number.isFinite(distribution[level]) &&
        distribution[level] >= 0 &&
        distribution[level] <= 100,
    ) ||
    Math.abs(
      RISK_LEVELS.reduce((sum, level) => sum + distribution[level], 0) - 100,
    ) > 0.01
  ) {
    return (
      <p className="text-xs text-secondary">Risk distribution unavailable</p>
    );
  }
  const segments = RISK_LEVELS.map((level) => ({
    level,
    percent: distribution[level],
    description:
      RISK_CONFIG[level].label +
      " " +
      metric(distribution[level], "%") +
      " (" +
      metric(summary.distance_miles_by_risk?.[level], " mi") +
      ")",
  }));
  return (
    <div
      role="img"
      className="flex h-1.5 overflow-hidden rounded-full bg-slate-200"
      aria-label={
        "Distance by weather risk. " +
        segments.map((segment) => segment.description).join(", ")
      }
    >
      {segments.map(
        ({ level, percent, description }) =>
          percent > 0 && (
            <span
              key={level}
              title={description}
              style={{
                width: percent + "%",
                backgroundColor: RISK_CONFIG[level].color,
              }}
            />
          ),
      )}
    </div>
  );
}
