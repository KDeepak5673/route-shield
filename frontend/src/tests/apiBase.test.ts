import axios from "axios";
import { expect, it } from "vitest";
import { apiBase } from "../services/apiBase";

it("resolves resource paths under a single API version on Vercel", () => {
  const baseURL = apiBase("https://api.example.test/api/v1/", true);
  for (const url of ["/locations/search/", "/trips/analyze/", "/weather/corridor/"]) {
    expect(axios.getUri({ baseURL, url })).toBe("https://api.example.test/api/v1" + url);
  }
});

it("allows local preview but rejects missing, insecure or ambiguous hosted bases", () => {
  const local = "http://localhost:8000/api/v1";
  expect(apiBase(local, false)).toBe(local);
  for (const value of [
    local, undefined, "https://api.example.test", "http://api.example.test/api/v1",
    "https://api.example.test/api/v1/api/v1", "https://api.example.test/api/v1?q=x",
    "https://user@api.example.test/api/v1",
  ]) expect(() => apiBase(value, true)).toThrow("VITE_API_BASE_URL");
});
