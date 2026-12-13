import type { CheckpointRisk } from "../../types/risk.types";
import {
  assessment,
  criticalWarning,
  missingFields,
} from "../../utils/checkpoints";
import { metric } from "../../utils/routePresentation";
import RiskBadge from "./RiskBadge";

export default function CheckpointRiskDetails({
  risk,
  weight,
}: {
  risk?: CheckpointRisk;
  weight?: number;
}) {
  const warning = criticalWarning(risk);
  return (
    <div className="space-y-3 text-xs leading-relaxed text-secondary">
      <p>
        Analyzed cargo &middot;{" "}
        <strong className="text-ink">{metric(weight, " lb")}</strong>
      </p>
      {!risk ? (
        <p>Risk assessment unavailable.</p>
      ) : (
        <>
          {warning && (
            <p className="rounded-lg bg-red-100 p-2 font-semibold text-red-950">
              {warning}
            </p>
          )}
          <dl className="space-y-1.5 [&>div]:flex [&>div]:items-center [&>div]:justify-between [&_dd]:font-semibold">
            <div>
              <dt>Combined risk</dt>
              <dd>
                <RiskBadge level={risk.level} />
              </dd>
            </div>
            <div>
              <dt>Combined score</dt>
              <dd>{metric(risk.score, " / 4")}</dd>
            </div>
            <div>
              <dt>Highest known hazard</dt>
              <dd>
                <RiskBadge level={risk.known_max} />
              </dd>
            </div>
            <div>
              <dt>Assessment</dt>
              <dd>{assessment(risk)}</dd>
            </div>
          </dl>
          {!risk.data_complete && (
            <p className="rounded-lg bg-amber-50 p-2 text-amber-950">
              Some required weather data is missing.
              {risk.missing_fields?.length
                ? " " + missingFields(risk.missing_fields)
                : ""}
            </p>
          )}
          <p className="rounded-lg bg-app-background p-2 text-ink">
            {risk.explanation || "Explanation unavailable."}
          </p>
          {(
            [
              ["wind", "Wind"],
              ["rain", "Rainfall"],
              ["snow", "Snowfall"],
            ] as const
          ).map(([key, label]) => {
            const hazard = risk.hazards?.[key];
            return (
              <section
                key={key}
                className="space-y-1 border-t border-border pt-2"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-ink">{label}</h4>
                  <RiskBadge level={hazard?.level} />
                </div>
                <p>{hazard?.reason || "N/A"}</p>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
