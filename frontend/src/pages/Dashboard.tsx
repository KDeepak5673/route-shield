import { useState } from "react";
import type { FormEvent } from "react";

import { useMutation } from "@tanstack/react-query";
import { ShieldCheck, Route, ArrowDownUp } from "lucide-react";

import LocationAutocomplete from "../components/trip/LocationAutocomplete";
import MapView from "../components/map/MapView";

import { generateRoutes } from "../services/route.service";
import { formatDuration, formatDateTime, formatWeatherValue } from "../utils/formatters";

import type {
  Location,
  RouteResponse,
  TruckRoute,
} from "../types/route.types";

import RiskLegend from "../components/map/RiskLegend";
import RiskSummary from "../components/risk/RiskSummary";
import RiskBadge from "../components/risk/RiskBadge";

import RecommendationPanel from "../components/recommendation/RecommendationPanel";
import RouteComparison from "../components/recommendation/RouteComparison";
import RouteRecommendationStatus from "../components/recommendation/RouteRecommendationStatus";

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

      const recommendedId =
        response.recommendation?.recommended_route_id;

      const recommendedRoute = response.routes.find(
        (route) => route.id === recommendedId
      );

      setSelectedRouteId(
        recommendedRoute?.id
        ?? response.routes[0]?.id
        ?? null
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

  const selectedRoute = result?.routes.find(
    (route) => route.id === selectedRouteId,
  );

  return (
    <div className="flex min-h-dvh w-full flex-col bg-slate-50 lg:h-dvh lg:overflow-hidden">

      <header className="flex shrink-0 items-center gap-3 bg-brand-primary px-6 py-4 text-white">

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

      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[384px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">

        <aside className="min-h-0 min-w-0 space-y-5 border-r border-slate-200 bg-white p-5 lg:overflow-y-auto">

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
                        className={`flex-1 rounded-lg border p-2 text-sm ${interval === value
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
                  ? "Analyzing routes and weather..."
                  : "Analyze Routes"}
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

              {result.recommendation && (
                <RecommendationPanel
                  recommendation={result.recommendation}
                  routes={result.routes}
                  onRouteSelect={setSelectedRouteId}
                />
              )}

              {result.recommendation && (
                <details className="rounded-lg border border-slate-200 p-3">
                  <summary className="cursor-pointer font-semibold text-slate-800">
                    Compare all routes
                  </summary>

                  <div className="mt-3">
                    <RouteComparison
                      routes={result.routes}
                      recommendation={result.recommendation}
                      selectedRouteId={selectedRouteId}
                      onRouteSelect={setSelectedRouteId}
                    />
                  </div>
                </details>
              )}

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
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${selectedRouteId === route.id
                    ? "border-teal-600 bg-teal-50 ring-1 ring-teal-500"
                    : route.recommendation?.is_recommended
                      ? "border-teal-300 bg-white"
                      : "border-slate-200 bg-white"
                    }`}
                >

                  <h3 className="font-semibold">
                    {route.name}
                  </h3>

                  <p className="text-sm text-slate-500">
                    {route.description}
                  </p>
                  <RouteRecommendationStatus
                    recommendation={route.recommendation}
                  />

                  <p className="mt-2 text-sm">
                    {route.distance_miles.toLocaleString()} mi
                    {" · "}
                    {formatDuration(route.duration_seconds)}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Arrival: {formatDateTime(route.arrival_time)}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">

                    <div className="rounded-md bg-slate-100 p-2">

                      <p className="text-xs text-slate-500">
                        Checkpoints
                      </p>

                      <p className="font-semibold">
                        {route.checkpoint_count}
                      </p>

                    </div>

                    <div className="rounded-md bg-slate-100 p-2">

                      <p className="text-xs text-slate-500">
                        Sampling interval
                      </p>

                      <p className="font-semibold">
                        {route.checkpoint_interval_miles} mi
                      </p>

                    </div>

                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    ETA method:{" "}
                    {route.eta_method === "maneuver_based"
                      ? "Maneuver-based"
                      : route.eta_method === "mixed"
                        ? "Mixed section estimates"
                        : "Section-based"}
                  </p>

                  {route.weather_coverage && (

                    <div className="mt-3 space-y-2 border-t pt-3">

                      <div className="flex items-center justify-between">

                        <span className="text-xs text-slate-500">
                          Weather coverage
                        </span>

                        <span className="text-xs font-semibold">
                          {route.weather_coverage.coverage_percent}%
                        </span>

                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-slate-200">

                        <div
                          className="h-full rounded-full bg-teal-600"
                          style={{
                            width: `${route.weather_coverage.coverage_percent}%`,
                          }}
                        />

                      </div>

                      <p className="text-xs text-slate-500">

                        {route.weather_coverage.available_checkpoints}
                        {" / "}
                        {route.weather_coverage.total_checkpoints}
                        {" checkpoints with complete weather"}

                      </p>

                      {!route.weather_complete && (

                        <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-800">
                          Incomplete forecast coverage
                        </p>

                      )}

                    </div>
                  )}

                  {route.risk_summary && (
                    <RiskSummary summary={route.risk_summary} />
                  )}

                  {route.critical_violation && (
                    <p className="mt-2 text-sm font-semibold text-red-700">
                      Critical routing restriction
                    </p>
                  )}

                </button>
              ))}

              {selectedRoute && (
                <section className="space-y-3 border-t pt-4">

                  <details>

                    <summary className="cursor-pointer font-semibold">
                      Checkpoint details ({selectedRoute.checkpoint_count})
                    </summary>

                    <div className="mt-3 max-h-80 overflow-auto rounded-lg border">

                      <table className="w-full min-w-[700px] text-left text-xs">

                        <thead className="sticky top-0 bg-slate-100">

                          <tr>
                            <th className="p-2">
                              Point
                            </th>

                            <th className="p-2">
                              Miles
                            </th>

                            <th className="p-2">
                              ETA
                            </th>

                            <th className="p-2">
                              Wind (mph)
                            </th>

                            <th className="p-2">
                              Rain (in/hr)
                            </th>

                            <th className="p-2">
                              Snow (in/hr)
                            </th>
                            <th className="p-2">
                              Risk
                            </th>
                          </tr>

                        </thead>

                        <tbody>

                          {selectedRoute.checkpoints.map(
                            (checkpoint) => (

                              <tr
                                key={checkpoint.id}
                                className="border-t"
                              >

                                <td className="p-2">

                                  {formatWeatherValue(
                                    checkpoint.weather?.wind_mph,
                                    "",
                                    1,
                                  )}

                                </td>

                                <td className="p-2">

                                  {formatWeatherValue(
                                    checkpoint.weather?.rain_in_per_hour,
                                    "",
                                    3,
                                  )}

                                </td>

                                <td className="p-2">

                                  {formatWeatherValue(
                                    checkpoint.weather?.snow_in_per_hour,
                                    "",
                                    3,
                                  )}

                                </td>

                                <td className="p-2">
                                  <RiskBadge
                                    level={checkpoint.risk?.level ?? "UNKNOWN"}
                                  />
                                </td>

                                <td className="p-2">

                                  {checkpoint.type === "ORIGIN"
                                    ? "Origin"
                                    : checkpoint.type === "DESTINATION"
                                      ? "Destination"
                                      : `CP ${checkpoint.index}`}

                                </td>

                                <td className="p-2">
                                  {checkpoint.distance_miles}
                                </td>

                                <td className="p-2">
                                  {formatDateTime(checkpoint.eta)}
                                </td>

                              </tr>

                            ),
                          )}

                        </tbody>

                      </table>

                    </div>

                  </details>

                </section>
              )}

              {result?.risk_analyzed && (
                <p className="text-xs text-slate-500">
                  Weather risk assessed using forecast conditions
                  at each checkpoint's estimated arrival time
                  and the selected cargo weight.
                </p>
              )}
              {result?.routes.some(
                (route) => route.risk_summary?.has_no_travel,
              ) && (


                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900"
                  >
                    One or more routes contain No Travel conditions.
                    Review the route risk details before making
                    a travel decision.
                  </div>
                )}

            </section>
          )}

        </aside>

        <section className="relative h-[65dvh] min-h-[400px] min-w-0 lg:h-full lg:min-h-0 lg:overflow-hidden">

          <MapView
            routes={result?.routes ?? EMPTY_ROUTES}
            selectedRouteId={selectedRouteId}
            onRouteSelect={setSelectedRouteId}
            origin={result?.origin ?? origin}
            destination={result?.destination ?? destination}
          />

          {result?.risk_analyzed && <RiskLegend />}

          {selectedRoute && (
            <div className="pointer-events-none absolute bottom-10 left-1/2 z-10 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 shadow-md">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  {selectedRoute.name}
                </span>

                {selectedRoute.recommendation?.is_recommended && (
                  <span className="rounded-md bg-teal-100 px-2 py-1 text-xs font-semibold text-teal-800">
                    Recommended
                  </span>
                )}

                {selectedRoute.recommendation &&
                  !selectedRoute.recommendation.eligible && (
                    <span className="rounded-md bg-red-100 px-2 py-1 text-xs font-semibold text-red-900">
                      Excluded
                    </span>
                  )}

                {selectedRoute.risk_summary && (
                  <RiskBadge
                    level={selectedRoute.risk_summary.max_risk}
                  />
                )}
              </div>

              <p className="mt-1 text-xs text-slate-500">
                {selectedRoute.distance_miles.toLocaleString()} mi
                {" · "}
                {formatDuration(selectedRoute.duration_seconds)}
              </p>
            </div>
          )}

        </section>

        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="block text-xs text-slate-500 underline"
        >
          Weather data by Open-Meteo
        </a>


      </main>

    </div>
  );
}