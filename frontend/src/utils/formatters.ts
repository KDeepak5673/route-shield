export function formatDuration(
  seconds: number,
): string {

  const totalMinutes = Math.round(seconds / 60);

  const hours = Math.floor(totalMinutes / 60);

  const minutes = totalMinutes % 60;

  return `${hours}h ${minutes}m`;
}

export function formatDateTime(
  timestamp: string,
): string {

  return new Date(timestamp).toLocaleString(
    "en-US",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    },
  ) + " UTC";
}