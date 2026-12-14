import type { FeatureCollection, Point } from "geojson";
import { HOURS, VARIABLES, WEATHER } from "../constants/forecast.constants";
import type {
  Corridor,
  Forecast,
  Sample,
  Variable,
} from "../types/forecast.types";
import { validPoint } from "./mapGeometry";

export function samplesFor(corridor?: Corridor): Sample[] | undefined {
  if (corridor?.status !== "AVAILABLE") return;
  const points = corridor.points;
  if (
    !Array.isArray(points) ||
    !points.length ||
    points.length > 120 ||
    points.length !== corridor.sample_count
  )
    return;
  const ids = new Set<string>(),
    positions = new Set<string>();
  for (const p of points) {
    if (
      !p ||
      typeof p.id !== "string" ||
      !/^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,63}$/.test(p.id) ||
      !validPoint([p.lng, p.lat])
    )
      return;
    ids.add(p.id);
    positions.add([p.lat, p.lng].map((n) => Number(n.toFixed(5))).join(","));
  }
  if (ids.size !== points.length || positions.size !== points.length) return;
  return points.map(({ id, lat, lng }) => ({ id, lat, lng }));
}

function utc(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/.test(value) ||
    !Number.isFinite(Date.parse(value))
  )
    return false;
  return new Date(value).toISOString().slice(0, 19) === value.slice(0, 19);
}
const series = (a: unknown): a is unknown[] =>
  Array.isArray(a) && a.length === HOURS + 1;

export function validForecast(
  input: unknown,
  requested: Sample[],
): input is Forecast {
  if (!input || typeof input !== "object" || !requested.length) return false;
  const d = input as Partial<Forecast>;
  if (
    d.source !== "Open-Meteo" ||
    d.step_hours !== 1 ||
    d.horizon_hours !== HOURS ||
    !utc(d.generated_at) ||
    !utc(d.reference_time) ||
    !series(d.timestamps) ||
    !Array.isArray(d.warnings) ||
    !d.warnings.every((s) => typeof s === "string")
  )
    return false;
  const start = Date.parse(d.reference_time);
  if (
    start % 3600000 ||
    !d.timestamps.every(
      (t, i) => utc(t) && Date.parse(t) === start + i * 3600000,
    )
  )
    return false;
  const points = d.points;
  if (
    !Array.isArray(points) ||
    points.length !== requested.length ||
    d.sample_count !== requested.length
  )
    return false;
  for (const [i, p] of points.entries()) {
    const expected = requested[i];
    if (
      !p ||
      p.id !== expected.id ||
      p.lat !== expected.lat ||
      p.lng !== expected.lng ||
      (p.fetched_at !== null && !utc(p.fetched_at))
    )
      return false;
  }
  let valid = 0;
  for (const key of VARIABLES) {
    const coverage = d.coverage?.[key];
    if (
      d.units?.[key] !== WEATHER[key].unit ||
      !series(coverage?.valid_counts) ||
      !series(coverage?.percent)
    )
      return false;
    const counts = Array<number>(HOURS + 1).fill(0);
    for (const p of points) {
      if (!series(p[key])) return false;
      for (const [i, v] of p[key].entries()) {
        if (v === null) continue;
        if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return false;
        counts[i]++;
        valid++;
      }
    }
    for (const [i, count] of counts.entries()) {
      const percent = coverage.percent[i];
      if (
        coverage.valid_counts[i] !== count ||
        !Number.isFinite(percent) ||
        percent !== Math.round((count * 10000) / points.length) / 100
      )
        return false;
    }
  }
  return (
    d.status ===
    (valid === 0
      ? "UNAVAILABLE"
      : valid === points.length * (HOURS + 1) * VARIABLES.length
        ? "COMPLETE"
        : "PARTIAL")
  );
}

export function forecastFrame(
  data: Forecast,
  variable: Variable,
  hour: number,
): FeatureCollection<Point, { weight: number }> {
  const features: FeatureCollection<Point, { weight: number }>["features"] = [];
  for (const point of data.points) {
    const value = point[variable][hour];
    if (value === null || value === 0) continue;
    features.push({
      type: "Feature",
      id: point.id,
      geometry: { type: "Point", coordinates: [point.lng, point.lat] },
      properties: { weight: Math.min(1, value / WEATHER[variable].scale) },
    });
  }
  return { type: "FeatureCollection", features };
}
