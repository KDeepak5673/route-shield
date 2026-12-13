import { AlertTriangle } from "lucide-react";

import type {
  RouteRiskSummary,
} from "../../types/risk.types";

import RiskBadge from "./RiskBadge";
import RiskDistributionBar from "./RiskDistributionBar";

interface Props {
  summary: RouteRiskSummary;
}

export default function RiskSummary({ summary }: Props) {
  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">
          Maximum risk
        </span>

        <RiskBadge level={summary.max_risk} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-md bg-slate-50 p-2">
          <p className="text-xs text-slate-500">
            Average risk
          </p>

          <p className="font-semibold">
            {summary.average_risk === null
              ? "N/A"
              : `${summary.average_risk.toFixed(2)} / 4`}
          </p>
        </div>

        <div className="rounded-md bg-red-50 p-2">
          <p className="text-xs text-red-700">
            Severe miles
          </p>

          <p className="font-semibold text-red-800">
            {summary.severe_miles.toFixed(1)} mi
          </p>
        </div>

        <div className="rounded-md bg-orange-50 p-2">
          <p className="text-xs text-orange-700">
            High miles
          </p>

          <p className="font-semibold text-orange-800">
            {summary.high_miles.toFixed(1)} mi
          </p>
        </div>

        <div className="rounded-md bg-slate-100 p-2">
          <p className="text-xs text-slate-600">
            No Travel miles
          </p>

          <p className="font-semibold text-red-950">
            {summary.no_travel_miles.toFixed(1)} mi
          </p>
        </div>
      </div>

      <RiskDistributionBar summary={summary} />

      {summary.has_no_travel && (
        <div className="flex items-start gap-2 rounded-md bg-red-100 p-2 text-xs text-red-950">
          <AlertTriangle size={16} className="shrink-0" />

          <span>
            This route contains No Travel conditions
            under the assessment rules.
          </span>
        </div>
      )}

      {!summary.assessment_complete && (
        <div className="space-y-2 rounded-md bg-amber-50 p-2 text-xs text-amber-900">
          <p>
            Incomplete weather risk assessment.
            Average risk cannot be established.
          </p>

          <div className="flex items-center justify-between gap-2">
            <span>Highest known hazard</span>

            <RiskBadge level={summary.max_known_risk} />
          </div>
        </div>
      )}
    </div>
  );
}