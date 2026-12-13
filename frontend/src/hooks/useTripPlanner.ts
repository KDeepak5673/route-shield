import { useState } from "react";
import type { Location, RouteRequest } from "../types/route.types";

export type LocationField = Location | string;
type Interval = RouteRequest["checkpoint_interval_miles"];

type Errors = Partial<
  Record<"origin" | "destination" | "departure" | "weight" | "interval", string>
>;
export type TripPlannerState = ReturnType<typeof useTripPlanner>;

function validLocation(value: LocationField): value is Location {
  return (
    typeof value !== "string" &&
    !!value.name.trim() &&
    Number.isFinite(value.lat) &&
    Math.abs(value.lat) <= 90 &&
    Number.isFinite(value.lng) &&
    Math.abs(value.lng) <= 180
  );
}

export function useTripPlanner() {
  const [origin, updateOrigin] = useState<LocationField>("");
  const [destination, updateDestination] = useState<LocationField>("");
  const [departure, updateDeparture] = useState(() =>
    new Date(Date.now() + 3600000).toISOString().slice(0, 16),
  );
  const [weight, updateWeight] = useState("35000");
  const [interval, updateInterval] = useState<Interval>(25);
  const [errors, setErrors] = useState<Errors>({});
  function clearError(field: keyof Errors) {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function swapLocations() {
    clearError("origin");
    clearError("destination");
    updateOrigin(destination);
    updateDestination(origin);
  }

  function buildRequest(): RouteRequest | null {
    const issues: Errors = {};
    if (!validLocation(origin))
      issues.origin = "Select an origin from the suggestions.";
    if (!validLocation(destination))
      issues.destination = "Select a destination from the suggestions.";
    if (
      validLocation(origin) &&
      validLocation(destination) &&
      origin.lat === destination.lat &&
      origin.lng === destination.lng
    ) {
      issues.destination = "Choose a destination different from the origin.";
    }
    const time = new Date(departure + ":00Z");
    if (
      !Number.isFinite(time.getTime()) ||
      time.getTime() <= Date.now() ||
      time.toISOString().slice(0, 16) !== departure
    ) {
      issues.departure = "Select a valid future departure time in UTC.";
    }
    const load = Number(weight);
    if (
      !weight.trim() ||
      !Number.isFinite(load) ||
      load < 0 ||
      !/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(weight.trim())
    ) {
      issues.weight = "Enter a cargo weight of zero or more pounds.";
    }
    if (![10, 25, 50].includes(interval)) {
      issues.interval = "Select a checkpoint interval of 10, 25 or 50 miles.";
    }
    setErrors(issues);
    if (
      Object.keys(issues).length ||
      !validLocation(origin) ||
      !validLocation(destination)
    )
      return null;
    return {
      origin,
      destination,
      departure_time: time.toISOString(),
      load_weight_lb: load,
      checkpoint_interval_miles: interval,
    };
  }

  function matchesRequest(request: RouteRequest) {
    function matches(field: LocationField, submitted: Location) {
      return (
        typeof field !== "string" &&
        field.lat === submitted.lat &&
        field.lng === submitted.lng &&
        field.name === submitted.name
      );
    }
    return (
      matches(origin, request.origin) &&
      matches(destination, request.destination) &&
      departure === request.departure_time.slice(0, 16) &&
      weight.trim() !== "" &&
      Number(weight) === request.load_weight_lb &&
      interval === request.checkpoint_interval_miles
    );
  }

  return {
    origin,
    setOrigin(value: LocationField) {
      updateOrigin(value);
      clearError("origin");
      if (validLocation(destination)) clearError("destination");
    },
    destination,
    setDestination(value: LocationField) {
      updateDestination(value);
      clearError("destination");
    },
    swapLocations,
    departure,
    setDeparture(value: string) {
      updateDeparture(value);
      clearError("departure");
    },
    weight,
    setWeight(value: string) {
      updateWeight(value);
      clearError("weight");
    },
    interval,
    setInterval(value: Interval) {
      updateInterval(value);
      clearError("interval");
    },
    errors,
    validationError: Object.values(errors).join(" "),
    buildRequest,
    matchesRequest,
  };
}
