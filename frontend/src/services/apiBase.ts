// Services provide resource paths such as /trips/analyze/ without a version.
export function apiBase(value: string | undefined, hosted: boolean): string {
  const invalid = new Error(
    "Set VITE_API_BASE_URL to the API origin followed by /api/v1",
  );
  if (!value || !URL.canParse(value)) throw invalid;
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (hosted && local) ||
    (url.protocol !== "https:" && !(local && !hosted && url.protocol === "http:")) ||
    url.username || url.password || url.search || url.hash ||
    !/^\/api\/v1\/?$/.test(url.pathname)
  ) throw invalid;
  return url.origin + "/api/v1";
}
