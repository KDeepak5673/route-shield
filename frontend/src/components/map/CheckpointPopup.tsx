import { Popup } from "react-map-gl/maplibre";

import {
  MapPin,
  Clock,
  Navigation,
  Cloud,
} from "lucide-react";

import type {
  Checkpoint,
} from "../../types/route.types";

import {
  formatDateTime,
} from "../../utils/formatters";

interface Props {
  checkpoint: Checkpoint;
  routeName: string;
  onClose: () => void;
}

export default function CheckpointPopup({
  checkpoint,
  routeName,
  onClose,
}: Props) {

  return (
    <Popup
      latitude={checkpoint.lat}
      longitude={checkpoint.lng}
      anchor="bottom"
      offset={12}
      closeOnClick={false}
      onClose={onClose}
      maxWidth="300px"
    >
      <div className="min-w-[220px] space-y-3 p-2">

        <div className="flex items-center gap-2">

          <MapPin
            size={18}
            className="text-teal-600"
          />

          <div>
            <h3 className="font-semibold text-slate-900">
              Checkpoint {checkpoint.index}
            </h3>

            <p className="text-xs text-slate-500">
              {routeName}
            </p>
          </div>

        </div>

        <div className="space-y-3 border-t pt-3">

          <div className="flex items-start gap-2">

            <Navigation size={15} />

            <div>
              <p className="text-xs text-slate-500">
                Distance from origin
              </p>

              <p className="font-medium">
                {checkpoint.distance_miles} miles
              </p>
            </div>

          </div>

          <div className="flex items-start gap-2">

            <Clock size={15} />

            <div>
              <p className="text-xs text-slate-500">
                Estimated arrival
              </p>

              <p className="font-medium">
                {formatDateTime(checkpoint.eta)}
              </p>
            </div>

          </div>

          <div>
            <p className="text-xs text-slate-500">
              ETA estimation method
            </p>

            <p className="text-sm">
              {checkpoint.eta_method ===
                "maneuver_based"
                ? "Maneuver-based"
                : "Section-based estimate"}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500">
              Coordinates
            </p>

            <p className="text-xs">
              {checkpoint.lat.toFixed(5)},{" "}
              {checkpoint.lng.toFixed(5)}
            </p>
          </div>

        </div>

        <div className="flex items-center gap-2 rounded-md bg-slate-100 p-2 text-xs text-slate-500">

          <Cloud size={16} />

          Weather not yet assessed

        </div>

      </div>
    </Popup>
  );
}