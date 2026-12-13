import { useEffect, useRef } from "react";
import { Popup, useMap } from "react-map-gl/maplibre";
import type { Checkpoint } from "../../types/route.types";
import { formatDateTime } from "../../utils/formatters";
import { metric } from "../../utils/routePresentation";
import { checkpointName, criticalWarning } from "../../utils/checkpoints";
import RiskBadge from "../risk/RiskBadge";

interface Props {
  checkpoint: Checkpoint;
  routeName: string;
  onClose: () => void;
  onInspect: () => void;
}
export default function CheckpointPopup({
  checkpoint,
  routeName,
  onClose,
  onInspect,
}: Props) {
  const preview = useRef<HTMLElement>(null);
  const { current: map } = useMap();
  // Preserve MapLibre's anchor and transform. Nudge only overflow at rest,
  // accounting for the expanded credits and the navigation control.
  useEffect(() => {
    const element = preview.current?.closest<HTMLElement>(".maplibregl-popup");
    if (!map || !element) return;
    const container = map.getContainer();
    const credits = container.querySelector(".maplibregl-ctrl-attrib");
    const zoom = container.querySelector(".maplibregl-ctrl-group");
    function place() {
      if (!element || !map) return;
      element.style.translate = "";
      const frame = container.getBoundingClientRect();
      const anchor = map.project([checkpoint.lng, checkpoint.lat]);
      if (
        anchor.x < 0 ||
        anchor.x > frame.width ||
        anchor.y < 0 ||
        anchor.y > frame.height
      )
        return;
      const rect = element.getBoundingClientRect();
      const bottom = Math.min(
        frame.bottom,
        credits?.getBoundingClientRect().top ?? frame.bottom,
      );
      const y = Math.max(
        frame.top + 4 - rect.top,
        Math.min(0, bottom - 4 - rect.bottom),
      );
      const nav = zoom?.getBoundingClientRect();
      const right = nav && rect.top + y < nav.bottom ? nav.left : frame.right;
      const x = Math.max(
        frame.left + 4 - rect.left,
        Math.min(0, right - 4 - rect.right),
      );
      if (x || y) element.style.translate = x + "px " + y + "px";
    }
    const observer = new ResizeObserver(place);
    observer.observe(element);
    if (credits) observer.observe(credits);
    map.on("moveend", place);
    map.on("resize", place);
    place();
    return () => {
      observer.disconnect();
      map.off("moveend", place);
      map.off("resize", place);
    };
  }, [map, checkpoint]);
  const warning = criticalWarning(checkpoint.risk);
  return (
    <Popup
      latitude={checkpoint.lat}
      longitude={checkpoint.lng}
      offset={12}
      closeOnClick={false}
      onClose={onClose}
      maxWidth="min(268px, 74cqw)"
      focusAfterOpen={false}
    >
      <section
        ref={preview}
        aria-label="Checkpoint preview"
        className="w-[min(228px,56cqw)] space-y-1 text-xs text-secondary tabular-nums"
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <div className="flex items-center justify-between gap-1 pr-5">
          <h3 className="font-semibold text-brand-primary">
            {checkpointName(checkpoint)}
          </h3>
          <RiskBadge level={checkpoint.risk?.level} />
        </div>
        <p className="truncate">
          {routeName} &middot; {metric(checkpoint.distance_miles, " mi")}
        </p>
        <p>ETA {formatDateTime(checkpoint.eta)}</p>
        {warning && <p className="font-semibold text-red-900">{warning}</p>}
        <button
          type="button"
          id="checkpoint-preview-action"
          className="min-h-11 w-full rounded-md bg-brand-primary px-2 font-semibold text-white hover:bg-brand-hover"
          onClick={onInspect}
        >
          View checkpoint details
        </button>
      </section>
    </Popup>
  );
}
