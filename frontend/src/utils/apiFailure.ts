import { isAxiosError } from "axios";

const fields = {
  origin: "origin",
  destination: "destination",
  departure_time: "UTC departure",
  load_weight_lb: "cargo weight",
  checkpoint_interval_miles: "checkpoint interval",
  q: "location search",
};

export function retryDelay(error: unknown, now = Date.now()) {
  if (!isAxiosError(error)) return 0;
  const response = error.response;
  if (!response || ![429, 503].includes(response.status)) return 0;
  const value = String(response.headers?.["retry-after"] ?? "").trim();
  if (/^\d+$/.test(value)) {
    const ms = Number(value) * 1000;
    if (Number.isSafeInteger(ms)) return ms;
  }
  const date = Date.parse(value);
  if (Number.isFinite(date)) return Math.max(0, date - now);
  // When the provider gives no timer, briefly pause requests after a 429.
  return response.status === 429 ? 30000 : 0;
}

// Never interpolate raw provider text, HTML, Axios configuration or stack traces.
export function apiFailure(error: unknown) {
  const generic = {
    message: "The request could not be completed. Please try again.",
    retryable: true,
  };
  if (!isAxiosError(error)) return generic;
  const { response, code } = error;
  if (
    code === "ECONNABORTED" ||
    code === "ETIMEDOUT" ||
    response?.status === 408 ||
    response?.status === 504
  )
    return {
      ...generic,
      message: "The request timed out. Try again when the service responds.",
    };
  if (code === "RATE_LIMITED")
    return {
      ...generic,
      message: "Location search is paused. Wait before reopening suggestions.",
    };
  if (!response)
    return {
      ...generic,
      message: "Cannot reach RouteShield. Check your connection and try again.",
    };
  const { status, data } = response;
  if (status === 400 || status === 422) {
    const labels = Object.entries(fields)
      .filter(
        ([name]) =>
          data && typeof data === "object" && Object.hasOwn(data, name),
      )
      .map(([, label]) => label);
    return {
      retryable: false,
      message: labels.length
        ? "Check the submitted " + labels.join(", ") + " and submit again."
        : "The submitted details were rejected. Review the inputs before submitting again.",
    };
  }
  if (status === 429)
    return {
      ...generic,
      message: "Request limit reached. Please wait before trying again.",
    };
  if (status === 502 || status === 503)
    return {
      ...generic,
      message: "A provider could not complete this request. Try again later.",
    };
  if (status >= 500)
    return {
      ...generic,
      message: "RouteShield encountered a server error. Try again later.",
    };
  return {
    retryable: false,
    message:
      "This request was rejected. Check the inputs or contact the service administrator.",
  };
}
