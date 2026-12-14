import WeatherHeatmapLayer from "../components/map/WeatherHeatmapLayer";
import { afterEach, expect, it, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  act,
  cleanup,
  renderHook,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useContext } from "react";
import { response } from "./fixtures";
import type { Forecast } from "../types/forecast.types";
import { forecastFrame, samplesFor, validForecast } from "../utils/forecast";
import { useForecastPlayback } from "../hooks/useForecastPlayback";
import { ForecastContext } from "../hooks/useCorridorForecast";
import ForecastProvider from "../components/forecast/ForecastProvider";
import ForecastPanel from "../components/forecast/ForecastPanel";
import MapToolbar from "../components/map/MapToolbar";
import { DEFAULT_LAYERS } from "../constants/map.constants";
import { PLAYBACK_MS, VARIABLES } from "../constants/forecast.constants";
import api from "../services/api";

function trip(size = 2) {
  const result = response();
  result.analysis_timestamp = "2026-12-13T23:19:00+00:00";
  result.forecast_corridor = {
    status: "AVAILABLE",
    max_samples: 120,
    target_spacing_miles: 25,
    effective_spacing_miles: 25,
    sample_count: size,
    points: Array.from({ length: size }, (_, i) => ({
      id: "p" + i,
      lat: 39 + i / 100,
      lng: -105,
      route_ids: ["B"],
    })),
  };
  return { ...result, forecast_corridor: result.forecast_corridor };
}
const rows = (v: number) => Array<number>(49).fill(v);
function dataset(size = 2): Forecast {
  const timestamps = rows(0).map((_, i) =>
    new Date(Date.UTC(2026, 11, 13, 23 + i)).toISOString(),
  );
  const full = () => ({ valid_counts: rows(size), percent: rows(100) });
  return {
    reference_time: timestamps[0],
    generated_at: "2026-12-13T23:22:00.123456+00:00",
    timestamps,
    source: "Open-Meteo",
    horizon_hours: 48,
    step_hours: 1,
    status: "COMPLETE",
    sample_count: size,
    warnings: [],
    units: {
      wind_mph: "mph",
      rain_in_per_hour: "in/hr",
      snow_in_per_hour: "in/hr",
    },
    points: trip(size).forecast_corridor.points.map(({ id, lat, lng }) => ({
      id,
      lat,
      lng,
      fetched_at: timestamps[0],
      wind_mph: rows(10),
      rain_in_per_hour: rows(0),
      snow_in_per_hour: rows(0),
    })),
    coverage: {
      wind_mph: full(),
      rain_in_per_hour: full(),
      snow_in_per_hour: full(),
    },
  };
}
function Probe() {
  const state = useContext(ForecastContext);
  return <div data-testid="points">{state?.frame?.features.length}</div>;
}
function setup(result = trip()) {
  const post = vi.spyOn(api, "post");
  const client = new QueryClient();
  const tree = (data = result, previous = false) => (
    <QueryClientProvider client={client}>
      <ForecastProvider result={data}>
        <MapToolbar layers={DEFAULT_LAYERS} onLayers={vi.fn()} />
        <ForecastPanel previous={previous} />
        <Probe />
      </ForecastProvider>
    </QueryClientProvider>
  );
  const ui = render(tree());
  return {
    post,
    change: (next = result, previous = false) =>
      ui.rerender(tree(next, previous)),
  };
}
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const enable = () => click("Weather forecast");
const seek = (n: number) =>
  fireEvent.change(screen.getByRole("slider"), {
    target: { value: String(n) },
  });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("validates the common UTC axis, sample identity, measurements and per-frame coverage", () => {
  const points = samplesFor(trip().forecast_corridor)!;
  expect(validForecast(dataset(), points)).toBe(true);
  const corrupt: ((d: Forecast) => void)[] = [
    (d) => (d.timestamps[48] = d.timestamps[0]),
    (d) => (d.reference_time = d.timestamps[1]),
    (d) => (d.horizon_hours = 47 as 48),
    (d) => (d.points[1].id = "p0"),
    (d) => (d.points[0].lng = 42),
    (d) => d.points[1].snow_in_per_hour.pop(),
    (d) => (d.points[1].wind_mph[3] = NaN),
    (d) => (d.points[1].rain_in_per_hour[2] = -1),
    (d) => (d.points[1].rain_in_per_hour[2] = null),
    (d) => (d.coverage.wind_mph.percent[0] = 0),
    (d) => (d.units.wind_mph = "km/h"),
    (d) => (d.status = "PARTIAL"),
  ];
  for (const mutate of corrupt) {
    const f = dataset();
    mutate(f);
    expect(validForecast(f, points)).toBe(false);
  }
  const bad = trip().forecast_corridor;
  bad.points[0].lat = 100;
  expect(samplesFor(bad)).toBeUndefined();
});

it("builds stable longitude-first frames at maximum budget with constant saturation across time", () => {
  const f = dataset(120);
  expect(validForecast(f, samplesFor(trip(120).forecast_corridor)!)).toBe(true);
  for (const [i, key] of VARIABLES.entries()) {
    const scale = [40, 0.5, 2][i];
    for (const p of f.points) p[key][0] = scale / 2;

    f.points[1][key][48] = scale / 2;
    f.points[0][key][48] = scale * 2;
    const a = forecastFrame(f, key, 0),
      b = forecastFrame(f, key, 48);
    expect(a.features).toHaveLength(120);
    expect(a.features[0].geometry.coordinates).toEqual([-105, 39]);
    expect(a.features[1].id).toBe(b.features[1].id);
    expect(a.features[1].properties.weight).toBe(0.5);
    expect(b.features[1].properties.weight).toBe(0.5);
    expect(b.features[0].properties.weight).toBe(1);
  }
});

it("loads once, keeps the analyzed corridor for draft edits and changes 49 frames locally", async () => {
  const result = trip(),
    before = structuredClone(result);
  const { post, change } = setup(result);
  post.mockResolvedValue({ data: dataset() });
  expect(post).not.toHaveBeenCalled();
  enable();
  const slider = await screen.findByRole("slider");
  expect(post).toHaveBeenCalledWith(
    "/weather/corridor/",
    { points: samplesFor(result.forecast_corridor) },
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  for (let i = 0; i <= 48; i++)
    fireEvent.change(slider, { target: { value: String(i) } });
  expect(slider.getAttribute("aria-valuetext")).toContain("Dec 15, 2026");
  fireEvent.click(screen.getByLabelText("Rain"));
  expect(screen.getByText(/No rain at reporting samples/)).toBeTruthy();
  expect(screen.getByTestId("points").textContent).toBe("0");
  fireEvent.click(screen.getByLabelText("Snow"));
  expect(screen.getByText(/No snow at reporting samples/)).toBeTruthy();
  change(result, true);
  expect(screen.getByText(/previous analyzed corridor/)).toBeTruthy();
  enable();
  enable();
  expect(screen.getByRole<HTMLInputElement>("slider").value).toBe("48");
  click("Layers");
  click("Reset layer visibility");
  expect(screen.queryByRole("slider")).toBeNull();
  expect(post).toHaveBeenCalledTimes(1);
  expect(result).toEqual(before);
});

it("separates partial wind, zero wind and unavailable frames from usable precipitation", async () => {
  const data = dataset();
  data.status = "PARTIAL";
  data.points[0].wind_mph[0] = null;
  data.points[1].wind_mph[0] = 0;
  for (const p of data.points) p.wind_mph[1] = null;
  data.coverage.wind_mph.valid_counts.splice(0, 2, 1, 0);
  data.coverage.wind_mph.percent.splice(0, 2, 50, 0);
  data.points[0].rain_in_per_hour[1] = 0.1;
  setup().post.mockResolvedValue({ data });
  enable();
  await screen.findByRole("slider");
  expect(screen.getByText(/Wind coverage 1\/2/)).toBeTruthy();
  expect(screen.getByText(/Calm wind/)).toBeTruthy();
  click("Next hour");
  expect(screen.getByText("Wind unavailable for this hour.")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Rain"));
  expect(screen.getByTestId("points").textContent).toBe("1");
  expect(screen.queryByRole("table")).toBeNull();
  fireEvent.click(screen.getByText(/Sample values/));
  expect(await screen.findByText("0.1")).toBeTruthy();
  click("Previous hour");
  expect(screen.getByRole<HTMLInputElement>("slider").value).toBe("0");
});

it("aborts obsolete requests and ignores late completion even for reused sample IDs", async () => {
  const { post, change } = setup();
  let resolve!: (value: { data: Forecast }) => void;
  post
    .mockImplementationOnce(() => new Promise((r) => (resolve = r)))
    .mockResolvedValueOnce({ data: dataset() });
  enable();
  const signal = post.mock.calls[0][2]?.signal;
  change(trip());
  expect(signal?.aborted).toBe(true);
  expect(screen.queryByRole("slider")).toBeNull();
  enable();
  await screen.findByRole("slider");
  const obsolete = dataset();
  obsolete.points[0].wind_mph[0] = 999;
  await act(async () => resolve({ data: obsolete }));
  expect(screen.queryByText("999")).toBeNull();
  expect(post).toHaveBeenCalledTimes(2);
  seek(48);
  change(trip());
  expect(screen.queryByRole("slider")).toBeNull();
});

it("shows validation failure and retains the same forecast on rate-limited refresh", async () => {
  const { post } = setup();
  post
    .mockResolvedValueOnce({ data: {} })
    .mockResolvedValueOnce({ data: dataset() })
    .mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 429, headers: { "retry-after": "60" } },
    });
  enable();
  await screen.findByText(/Invalid forecast response/);
  click("Refresh forecast");
  await screen.findByRole("slider");
  seek(12);
  click("Refresh forecast");
  await screen.findByText(/last valid forecast/);
  expect(screen.getByRole<HTMLInputElement>("slider").value).toBe("12");
  click("Refresh forecast");
  enable();
  enable();
  await waitFor(() => expect(post).toHaveBeenCalledTimes(3));
});

it("pauses playback on manual seek, hidden document, overlay removal and replacement, and stops at 48", () => {
  vi.useFakeTimers();
  const { result, rerender, unmount } = renderHook(
    ({ enabled, version }) => useForecastPlayback(enabled, version),
    { initialProps: { enabled: true, version: 1 } },
  );
  const play = () => act(() => result.current.togglePlay());
  const advance = (n: number) =>
    act(() => vi.advanceTimersByTime(PLAYBACK_MS * n));
  play();
  advance(2);
  expect(result.current.hour).toBe(2);
  play();
  advance(1);
  expect(result.current.hour).toBe(2);
  play();
  act(() => result.current.seek(47));
  expect(result.current.playing).toBe(false);
  play();
  advance(2);
  expect(result.current.hour).toBe(48);
  expect(result.current.playing).toBe(false);
  play();
  expect(result.current.hour).toBe(0);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(result.current.playing).toBe(false);
  hidden.mockRestore();
  play();
  advance(1);
  rerender({ enabled: false, version: 1 });
  expect(vi.getTimerCount()).toBe(0);
  rerender({ enabled: true, version: 1 });
  play();
  rerender({ enabled: true, version: 2 });
  expect(result.current.hour).toBe(0);
  expect(result.current.playing).toBe(false);
  play();
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

const mockMap = vi.hoisted(() => ({
  getLayer: vi.fn(),
  getSource: vi.fn(),
  addSource: vi.fn(),
  addLayer: vi.fn(),
  removeLayer: vi.fn(),
  removeSource: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
}));
vi.mock("react-map-gl/maplibre", () => ({
  useMap: () => ({ current: { getMap: () => mockMap } }),
}));

it("waits for the route anchor, updates only forecast data and cleans up its listener", async () => {
  const client = new QueryClient();
  const data = dataset();
  const source = { setData: vi.fn() };
  vi.spyOn(api, "post").mockResolvedValue({ data });
  mockMap.getLayer.mockReturnValue(undefined);
  const ui = render(
    <QueryClientProvider client={client}>
      <ForecastProvider result={trip()}>
        <MapToolbar layers={DEFAULT_LAYERS} onLayers={vi.fn()} />
        <WeatherHeatmapLayer />
        <ForecastPanel previous={false} />
      </ForecastProvider>
    </QueryClientProvider>,
  );
  enable();
  await screen.findByRole("slider");
  expect(mockMap.addLayer).not.toHaveBeenCalled();
  const sync = mockMap.on.mock.calls[0][1];
  mockMap.getLayer.mockImplementation((id) => id === "route-risk-other");
  mockMap.addSource.mockImplementation(() =>
    mockMap.getSource.mockReturnValue(source),
  );
  mockMap.addLayer.mockImplementation(() =>
    mockMap.getLayer.mockReturnValue(true),
  );
  sync();
  await waitFor(() =>
    expect(mockMap.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({ type: "heatmap", source: "corridor-forecast" }),
      "route-risk-other",
    ),
  );
  seek(48);
  expect(source.setData).toHaveBeenCalledTimes(1);
  expect(mockMap.addSource).toHaveBeenCalledTimes(1);
  ui.unmount();
  expect(mockMap.off).toHaveBeenCalledWith("styledata", sync);
  expect(mockMap.removeSource).toHaveBeenCalledWith("corridor-forecast");
});

it("reports all-unavailable data, then replaces the forecast on explicit refresh", async () => {
  const unavailable = dataset();
  unavailable.status = "UNAVAILABLE";
  for (const key of VARIABLES) {
    unavailable.coverage[key] = { percent: rows(0), valid_counts: rows(0) };
    for (const point of unavailable.points) point[key].fill(null);
  }
  const { post } = setup();
  post
    .mockResolvedValueOnce({ data: unavailable })
    .mockResolvedValueOnce({ data: dataset() })
    .mockResolvedValueOnce({ data: dataset() });
  enable();
  await screen.findByText(/Forecast unavailable for this corridor/);
  expect(screen.queryByRole("slider")).toBeNull();
  click("Refresh forecast");
  await screen.findByRole("slider");
  seek(12);
  click("Play forecast");
  click("Refresh forecast");
  await waitFor(() =>
    expect(screen.getByRole<HTMLInputElement>("slider").value).toBe("0"),
  );
  expect(screen.getByRole("button", { name: "Play forecast" })).toBeTruthy();
  expect(post).toHaveBeenCalledTimes(3);
});
