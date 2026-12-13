import type { TruckRoute } from "../../types/route.types";
import type { TripRecommendation } from "../../types/recommendation.types";

interface Props {
  route: TruckRoute;
  trip?: TripRecommendation;
  recommended: boolean;
}
export default function RouteRecommendationStatus({
  route,
  trip,
  recommended,
}: Props) {
  const meta = route.recommendation;
  const fastest =
    trip?.fastest_route_id === route.id || (!trip && meta?.is_fastest);
  const eligibleFastest =
    trip?.fastest_eligible_route_id === route.id ||
    (!trip && meta?.is_fastest_eligible);
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs font-medium [&>span]:rounded [&>span]:px-1.5 [&>span]:py-0.5">
      {recommended && (
        <span className="bg-brand-primary text-white">Recommended</span>
      )}
      {meta?.eligible === false ? (
        <span className="bg-red-100 text-red-950">Excluded</span>
      ) : (
        <span className="bg-slate-100 text-secondary">
          {meta?.eligible ? "Eligible" : "Eligibility N/A"}
        </span>
      )}
      {fastest ? (
        <span className="bg-blue-50 text-blue-900">Fastest overall</span>
      ) : (
        eligibleFastest && (
          <span className="bg-blue-50 text-blue-900">Fastest eligible</span>
        )
      )}
    </div>
  );
}
