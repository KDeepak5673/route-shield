import type { TruckRoute } from "../../types/route.types";
const labels: Record<string, string> = {
  NO_TRAVEL: "No Travel conditions",
  UNKNOWN_RISK: "Unknown weather risk",
  INCOMPLETE_ASSESSMENT: "Incomplete assessment",
  ROUTING_RESTRICTION: "Routing restriction",
  MISSING_RISK_ASSESSMENT: "Risk assessment unavailable",
  INVALID_METRICS: "Missing or invalid ranking metrics",
};

export default function RouteExclusionNotice({ route }: { route: TruckRoute }) {
  const meta = route.recommendation;
  if (meta?.eligible !== false) return null;
  const reasons = meta.reasons ?? [];
  return (
    <div className="rounded-lg bg-red-50 p-2 text-xs text-red-950">
      {reasons.length ? (
        <>
          {meta.explanation &&
            !reasons.some((reason) => reason.message === meta.explanation) && (
              <p className="mb-1 font-semibold">{meta.explanation}</p>
            )}
          <ul className="space-y-1">
            {reasons.map((reason, index) => (
              <li key={index}>
                {reason.message || labels[reason.code] || reason.code}
              </li>
            ))}
          </ul>
        </>
      ) : (
        meta.explanation || "Exclusion reason unavailable."
      )}
    </div>
  );
}
