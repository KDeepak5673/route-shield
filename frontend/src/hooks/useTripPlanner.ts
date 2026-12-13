import { useState } from "react";
import type { Location, RouteRequest } from "../types/route.types";

export type LocationField = Location | string;
type Interval = RouteRequest["checkpoint_interval_miles"];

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
  const [origin, setOrigin] = useState<LocationField>("");
  const [destination, setDestination] = useState<LocationField>("");
  const [departure, setDeparture] = useState(() =>
    new Date(Date.now() + 3600000).toISOString().slice(0, 16),
  );
  const [weight, setWeight] = useState("35000");
  const [interval, setInterval] = useState<Interval>(25);
  const [validationError, setValidationError] = useState("");

  function swapLocations() {
    setOrigin(destination);
    setDestination(origin);
  }

  function buildRequest(): RouteRequest | null {
    function reject(message: string) {
      setValidationError(message);
      return null;
    }
    if (!validLocation(origin) || !validLocation(destination)) {
      return reject(
        "Select a valid origin and destination from the suggestions.",
      );
    }
    if (origin.lat === destination.lat && origin.lng === destination.lng) {
      return reject("Origin and destination must be different.");
    }
    const time = new Date(departure + ":00Z");
    if (
      !Number.isFinite(time.getTime()) ||
      time.getTime() <= Date.now() ||
      time.toISOString().slice(0, 16) !== departure
    ) {
      return reject("Select a valid future departure time in UTC.");
    }
    const load = Number(weight);
    if (!weight.trim() || !Number.isFinite(load) || load < 0) {
      return reject("Enter a valid non-negative cargo weight.");
    }
    if (![10, 25, 50].includes(interval)) {
      return reject("Select a checkpoint interval of 10, 25 or 50 miles.");
    }
    setValidationError("");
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
    setOrigin,
    destination,
    setDestination,
    swapLocations,
    departure,
    setDeparture,
    weight,
    setWeight,
    interval,
    setInterval,
    validationError,
    buildRequest,
    matchesRequest,
  };
}
