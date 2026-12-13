import type { Checkpoint } from "../types/route.types";
import type { CheckpointRisk } from "../types/risk.types";
export function checkpointName(point: Checkpoint) {
  return point.type === "ORIGIN"
    ? "Origin"
    : point.type === "DESTINATION"
      ? "Destination"
      : "Checkpoint " + point.index;
}
export function assessment(risk?: CheckpointRisk) {
  return risk?.data_complete == null
    ? "N/A"
    : risk.data_complete
      ? "Complete"
      : "Incomplete";
}
export function criticalWarning(risk?: CheckpointRisk) {
  if (risk?.level === "NO_TRAVEL" || risk?.known_max === "NO_TRAVEL")
    return "No Travel hazard";
  if (risk?.level === "SEVERE" || risk?.known_max === "SEVERE")
    return "Severe weather hazard";
}
export function missingFields(fields: string[] = []) {
  return fields.map((name) => name.replaceAll("_", " ")).join(", ");
}
