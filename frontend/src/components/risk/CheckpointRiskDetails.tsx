import type {
  CheckpointRisk,
} from "../../types/risk.types";

import RiskBadge from "./RiskBadge";

interface Props {
  risk?: CheckpointRisk;
}

export default function CheckpointRiskDetails({
  risk,
}: Props) {
  if (!risk) {
    return (
      <p className="border-t pt-3 text-xs text-slate-500">
        Risk assessment unavailable.
      </p>
    );
  }

  return (
    <div className="space-y-3 border-t pt-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">
          Weather risk
        </h4>

        <RiskBadge level={risk.level} />
      </div>

      <div className="space-y-2">
        {Object.entries(risk.hazards).map(
          ([name, hazard]) => (
            <div key={name} className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs capitalize text-slate-600">
                  {name} risk
                </span>

                <RiskBadge level={hazard.level} />
              </div>

              <p className="text-xs text-slate-500">
                {hazard.reason}
              </p>
            </div>
          ),
        )}
      </div>

      <div className="rounded-md bg-slate-100 p-2 text-xs text-slate-700">
        {risk.explanation}
      </div>

      {!risk.data_complete && (
        <div className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">
          <p>Some required weather data is missing.</p>

          <div className="mt-2 flex items-center justify-between">
            <span>Highest known hazard</span>

            <RiskBadge level={risk.known_max} />
          </div>
        </div>
      )}
    </div>
  );
}