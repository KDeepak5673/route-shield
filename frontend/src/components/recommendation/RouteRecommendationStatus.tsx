import {
  ShieldCheck,
  Zap,
  AlertTriangle,
} from "lucide-react";

import type {
  RouteRecommendation,
} from "../../types/recommendation.types";

interface Props {
  recommendation?: RouteRecommendation;
}

export default function RouteRecommendationStatus({
  recommendation,
}: Props) {
  if (!recommendation) return null;

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {recommendation.rank !== null && (
          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
            Rank #{recommendation.rank}
          </span>
        )}

        {recommendation.is_recommended && (
          <span className="inline-flex items-center gap-1 rounded-md bg-teal-100 px-2 py-1 text-xs font-semibold text-teal-800">
            <ShieldCheck size={13} />
            Recommended
          </span>
        )}

        {recommendation.is_fastest && (
          <span className="inline-flex items-center gap-1 rounded-md bg-blue-100 px-2 py-1 text-xs font-medium text-blue-800">
            <Zap size={13} />
            Fastest overall
          </span>
        )}

        {recommendation.is_fastest_eligible &&
          !recommendation.is_fastest && (
            <span className="rounded-md bg-blue-100 px-2 py-1 text-xs font-medium text-blue-800">
              Fastest eligible
            </span>
          )}

        {!recommendation.eligible && (
          <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-1 text-xs font-semibold text-red-900">
            <AlertTriangle size={13} />
            Excluded
          </span>
        )}
      </div>

      {recommendation.explanation && (
        <p className="text-xs leading-relaxed text-slate-600">
          {recommendation.explanation}
        </p>
      )}
    </div>
  );
}