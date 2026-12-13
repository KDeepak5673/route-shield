import { LoaderCircle, TriangleAlert } from "lucide-react";
export type MapState = "loading" | "ready" | "style" | "webgl" | "tiles";
interface Props {
  state: MapState;
  empty: boolean;
  retry: () => void;
  dismiss: () => void;
}
export default function MapStatus({ state, empty, retry, dismiss }: Props) {
  if (state === "ready")
    return empty ? (
      <p className="pointer-events-none absolute left-2 top-2 rounded-lg bg-surface px-3 py-2 text-xs font-medium text-secondary shadow">
        Analyze a trip to see routes
      </p>
    ) : null;
  if (state === "tiles")
    return (
      <div
        role="status"
        className="absolute left-2 top-2 max-w-[70%] rounded-lg bg-amber-50 px-3 text-xs text-amber-950 shadow"
      >
        Some map data is unavailable.{" "}
        <button
          type="button"
          onClick={dismiss}
          className="min-h-11 font-semibold underline"
        >
          Dismiss
        </button>
      </div>
    );
  const loading = state === "loading";
  return (
    <div
      role={loading ? "status" : "alert"}
      className="pointer-events-none absolute inset-0 grid place-items-center p-4"
    >
      <div className="max-w-xs rounded-xl border border-border bg-surface p-4 text-center text-sm text-brand-primary shadow">
        {loading ? (
          <>
            <LoaderCircle
              className="mr-2 inline motion-safe:animate-spin"
              size={17}
              aria-hidden
            />
            Loading map…
          </>
        ) : (
          <>
            <TriangleAlert size={18} className="mx-auto mb-1" aria-hidden />
            <strong>
              {state === "webgl"
                ? "WebGL could not start"
                : "Map style unavailable"}
            </strong>
            <p className="my-2 text-xs text-secondary">
              Trip planning and route details are still available.
            </p>
            <button
              type="button"
              className="pointer-events-auto min-h-11 rounded-lg bg-brand-primary px-4 font-semibold text-white"
              onClick={retry}
            >
              Retry map
            </button>
          </>
        )}
      </div>
    </div>
  );
}
