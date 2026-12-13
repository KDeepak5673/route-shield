export function formatDuration(
  seconds: number,
): string {

  if (!Number.isFinite(seconds)) return "N/A";
  const totalMinutes = Math.round(seconds / 60);

  const hours = Math.floor(totalMinutes / 60);

  const minutes = totalMinutes % 60;

  return `${hours}h ${minutes}m`;
}

export function formatDateTime(
  timestamp?: string | null,
): string {

  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return "N/A";
  return new Date(timestamp).toLocaleString(
    "en-US",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    },
  ) + " UTC";
}

export function formatWeatherValue(
  value: number | null | undefined,
  unit: string,
  decimals = 1,
): string {

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "N/A";
  }

  return `${value.toFixed(decimals)} ${unit}`;
}
