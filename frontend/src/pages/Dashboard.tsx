import { useState } from "react";
import type { FormEvent } from "react";

import { useMutation } from "@tanstack/react-query";
import { ShieldCheck, Route, ArrowDownUp } from "lucide-react";

import LocationAutocomplete from "../components/trip/LocationAutocomplete";
import MapView from "../components/map/MapView";

import { generateRoutes } from "../services/route.service";
import { formatDuration, formatDateTime } from "../utils/formatters";

import type {
  Location,
  RouteResponse,
  TruckRoute,
} from "../types/route.types";

const EMPTY_ROUTES: TruckRoute[] = [];

export default function Dashboard() {

  const [origin, setOrigin] =
    useState<Location | null>(null);

  const [destination, setDestination] =
    useState<Location | null>(null);

  const [departure, setDeparture] = useState(
    () => new Date(
      Date.now() + 60 * 60 * 1000
    ).toISOString().slice(0, 16),
  );

  const [weight, setWeight] = useState("35000");

  const [interval, setInterval] =
    useState<10 | 25 | 50>(25);

  const [result, setResult] =
    useState<RouteResponse | null>(null);

  const [selectedRouteId, setSelectedRouteId] =
    useState<string | null>(null);

  const [validationError, setValidationError] =
    useState("");

  const mutation = useMutation({
    mutationFn: generateRoutes,

    onSuccess: (response) => {
      setResult(response);
      setSelectedRouteId(
        response.routes[0]?.id ?? null,
      );
    },
  });

  function handleSubmit(event: FormEvent) {

    event.preventDefault();

    setValidationError("");

    if (!origin || !destination) {
      setValidationError(
        "Select both origin and destination."
      );
      return;
    }

    const loadWeight = Number(weight);

    if (
      weight.trim() === "" ||
      !Number.isFinite(loadWeight) ||
      loadWeight < 0
    ) {
      setValidationError("Enter a valid load weight.");
      return;
    }

    const departureTime = new Date(`${departure}:00Z`);

    if (
      !Number.isFinite(departureTime.getTime()) ||
      departureTime.getTime() <= Date.now()
    ) {
      setValidationError(
        "Select a future departure time."
      );
      return;
    }

    setResult(null);
    setSelectedRouteId(null);

    mutation.mutate({
      origin,
      destination,
      departure_time: departureTime.toISOString(),
      load_weight_lb: loadWeight,
      checkpoint_interval_miles: interval,
    });
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">

      <header className="flex items-center gap-3 bg-brand-primary px-6 py-4 text-white">

        <ShieldCheck size={28} />

        <div>
          <h1 className="text-lg font-bold">
            RouteShield
          </h1>

          <p className="text-xs text-slate-300">
            Weather-Aware Truck Routing
          </p>
        </div>

      </header>

      <main className="flex flex-1 flex-col lg:h-[calc(100dvh-76px)] lg:flex-row">

        <aside className="w-full space-y-5 overflow-y-auto border-r border-slate-200 bg-white p-5 lg:w-96 lg:shrink-0">

          <div>
            <h2 className="text-xl font-semibold">
              Plan your trip
            </h2>

            <p className="text-sm text-slate-500">
              Find available truck routes.
            </p>
          </div>

          <form
            className="space-y-4"
            onSubmit={handleSubmit}
          >

            <fieldset
              disabled={mutation.isPending}
              className="space-y-4"
            >

              <LocationAutocomplete
                label="Origin"
                placeholder="Enter starting location"
                value={origin}
                onChange={setOrigin}
              />

              <button
                type="button"
                aria-label="Swap origin and destination"
                className="rounded-md border p-2"
                onClick={() => {
                  setOrigin(destination);
                  setDestination(origin);
                }}
              >
                <ArrowDownUp size={16} />
              </button>

              <LocationAutocomplete
                label="Destination"
                placeholder="Enter destination"
                value={destination}
                onChange={setDestination}
              />

              <label className="block space-y-2 text-sm">

                <span>Departure date and time (UTC)</span>

                <input
                  type="datetime-local"
                  required
                  value={departure}
                  onChange={(event) =>
                    setDeparture(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 p-3"
                />

              </label>

              <label className="block space-y-2 text-sm">

                <span>Load weight (lb)</span>

                <input
                  type="number"
                  min="0"
                  required
                  value={weight}
                  onChange={(event) =>
                    setWeight(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 p-3"
                />

              </label>

              <div className="space-y-2">

                <p className="text-sm">
                  Checkpoint interval
                </p>

                <div className="flex gap-2">
                  {([10, 25, 50] as const).map(
                    (value) => (
                      <button
                        type="button"
                        key={value}
                        aria-pressed={interval === value}
                        onClick={() => setInterval(value)}
                        className={`flex-1 rounded-lg border p-2 text-sm ${
                          interval === value
                            ? "bg-brand-primary text-white"
                            : "bg-white text-slate-700"
                        }`}
                      >
                        {value} mi
                      </button>
                    ),
                  )}
                </div>

              </div>

              {validationError && (
                <p role="alert" className="text-sm text-red-600">
                  {validationError}
                </p>
              )}

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-accent p-3 font-medium text-white disabled:opacity-50"
              >
                <Route size={18} />

                {mutation.isPending
                  ? "Generating routes..."
                  : "Generate Routes"}
              </button>

            </fieldset>

          </form>

          {mutation.isError && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              Route generation failed. Check the API response and try again.
            </p>
          )}

          {result && (
            <section className="space-y-3 border-t pt-4">

              <h2 className="font-semibold">
                {result.route_count} available routes
              </h2>

              {result.warnings.map((warning) => (
                <p
                  key={warning}
                  className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800"
                >
                  {warning}
                </p>
              ))}

              {result.routes.map((route) => (
                <button
                  type="button"
                  key={route.id}
                  aria-pressed={
                    selectedRouteId === route.id
                  }
                  onClick={() =>
                    setSelectedRouteId(route.id)
                  }
                  className={`w-full rounded-lg border p-4 text-left ${
                    selectedRouteId === route.id
                      ? "border-teal-600 bg-teal-50"
                      : "border-slate-200"
                  }`}
                >

                  <h3 className="font-semibold">
                    {route.name}
                  </h3>

                  <p className="text-sm text-slate-500">
                    {route.description}
                  </p>

                  <p className="mt-2 text-sm">
                    {route.distance_miles.toLocaleString()} mi
                    {" · "}
                    {formatDuration(route.duration_seconds)}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Arrival: {formatDateTime(route.arrival_time)}
                  </p>

                  {route.critical_violation && (
                    <p className="mt-2 text-sm font-semibold text-red-700">
                      Critical routing restriction
                    </p>
                  )}

                </button>
              ))}

              <p className="text-xs text-slate-500">
                Weather risk has not yet been assessed.
              </p>

            </section>
          )}

        </aside>

        <section className="h-[65vh] flex-1 lg:h-full">

          <MapView
            routes={result?.routes ?? EMPTY_ROUTES}
            selectedRouteId={selectedRouteId}
            onRouteSelect={setSelectedRouteId}
            origin={result?.origin ?? origin}
            destination={
              result?.destination ?? destination
            }
          />

        </section>

      </main>

    </div>
  );
}