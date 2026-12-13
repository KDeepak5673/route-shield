import { RISK_CONFIG, RISK_LEVELS } from "../../constants/risk.constants";
import type { RouteRiskSummary } from "../../types/risk.types";
import { metric } from "../../utils/routePresentation";
import RiskBadge from "./RiskBadge";

export default function RiskSummary({
  summary,
}: {
  summary?: RouteRiskSummary;
}) {
  if (!summary)
    return (
      <p className="rounded-lg bg-amber-50 p-2 text-amber-950">
        Risk assessment unavailable.
      </p>
    );
  return (
    <section className="space-y-2">
      <h4 className="font-semibold text-ink">
        Risk assessment &middot;{" "}
        {summary.assessment_complete === true
          ? "Complete"
          : summary.assessment_complete === false
            ? "Incomplete"
            : "N/A"}
      </h4>
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          Maximum <RiskBadge level={summary.max_risk} />
        </div>
        <div>
          Highest known <RiskBadge level={summary.max_known_risk} />
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {RISK_LEVELS.map((level) => (
          <div key={level} className="flex flex-wrap items-center gap-1">
            <dt className="flex items-center gap-1">
              <span
                aria-hidden
                className="size-2 rounded-sm"
                style={{ backgroundColor: RISK_CONFIG[level].color }}
              />
              {RISK_CONFIG[level].label}
            </dt>
            <dd className="ml-auto font-medium text-ink">
              {metric(summary.distance_miles_by_risk?.[level], " mi")}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
