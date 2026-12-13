import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode, Ref } from "react";
import type { FeatureCollection } from "geojson";
import { generateRoutes } from "../services/route.service";
vi.mock("../services/route.service", () => ({ generateRoutes: vi.fn() }));
import { route } from "./fixtures";
import MapWorkspace from "../components/map/MapWorkspace";
import {
  buildBounds,
  routeBounds,
  pickFeature,
  routeFeatures,
  checkpointFeatures,
} from "../utils/mapGeometry";
import {
  CHECKPOINT_LAYER_ID as points,
  SELECTED_ROUTE_LAYER_ID as line,
  OTHER_ROUTE_LAYER_ID as other,
} from "../constants/map.constants";

const map = {
  getBounds: () => ({ contains: () => true }),
  fitBounds: vi.fn(),
  resize: vi.fn(),
  getContainer: () => ({ clientWidth: 800, clientHeight: 500 }),
  getMap: () => map,
};
const sources = new Map<string, FeatureCollection>();
const layers = new Map<
  string,
  { filter: unknown; layout: { visibility: string } }
>();
let interactive: string[] = [];
vi.mock("react-map-gl/maplibre", async () => {
  const { useImperativeHandle } = await import("react");
  return {
    default: function TestMap({
      ref,
      children,
      interactiveLayerIds,
      onLoad,
      onError,
    }: {
      ref: Ref<typeof map>;
      children: ReactNode;
      interactiveLayerIds: string[];
      onLoad: () => void;
      onError: (e: unknown) => void;
    }) {
      useImperativeHandle(ref, () => map, []);
      interactive = interactiveLayerIds;
      return (
        <div>
          {children}
          <button onClick={onLoad}>Load</button>
          <button onClick={() => onError({ target: null, error: Error() })}>
            WebGL error
          </button>
          <button
            onClick={() =>
              onError({ target: { getStyle: () => undefined }, error: Error() })
            }
          >
            Style error
          </button>
          <button
            onClick={() => onError({ target: {}, tile: {}, error: Error() })}
          >
            Tile error
          </button>
        </div>
      );
    },
    Source: ({
      id,
      data,
      children,
    }: {
      id: string;
      data: FeatureCollection;
      children: ReactNode;
    }) => {
      sources.set(id, data);
      return children;
    },
    Layer: (props: {
      id: string;
      filter: unknown;
      layout: { visibility: string };
    }) => {
      layers.set(props.id, props);
      return null;
    },
    NavigationControl: () => null,
    Marker: () => null,
    Popup: () => null,
  };
});
const button = (name: string) => screen.getByRole("button", { name });
const props = () => ({
  routes: [route("A"), route("B")],
  selectedRouteId: "A",
  riskAnalyzed: true,
  origin: null,
  destination: null,
  onCheckpointSelect: vi.fn(),
  onCheckpointClear: vi.fn(),
  onRouteSelect: vi.fn(),
});
beforeEach(() => {
  vi.stubGlobal("matchMedia", () =>
    Object.assign(new EventTarget(), { matches: true }),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  sources.clear();
  layers.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("uses every road part, valid endpoints and ignores missing or malformed bounds", () => {
  expect(
    routeBounds({
      type: "MultiLineString",
      coordinates: [
        [
          [9, 8],
          [10, -1],
        ],
        [
          [12, 15],
          [-1, 5],
        ],
      ],
    }),
  ).toEqual([-1, -1, 12, 15]);
  expect(routeBounds(undefined)).toBeNull();
  for (const coordinates of [
    [],
    [[1, 2]],
    [
      [1, 2],
      [NaN, 3],
    ],
    [
      [0, 91],
      [5, 1],
    ],
    [
      [181, 2],
      [1, 2],
    ],
  ])
    expect(routeBounds({ type: "LineString", coordinates })).toBeNull();
  const a = route("a");
  a.checkpoints[0].lng = -104.99;
  a.checkpoints[2].lng = -105.27;
  a.geometry.coordinates = [
    [-105, 39],
    [-105, 41],
  ];
  expect(buildBounds([a]).all).toEqual([-105.27, 39, -104.99, 41]);
  expect(buildBounds([]).all).toBeNull();
});

it("fits once per response, preserves the camera on selection and fits only the requested geometry", () => {
  const p = props();
  p.routes[1].geometry.coordinates = [
    [-109, 34],
    [-105, 40],
  ];
  const { rerender } = render(<MapWorkspace {...p} />);
  const all = button("Fit all routes") as HTMLButtonElement;
  expect(all.disabled).toBe(true);
  fireEvent.click(button("Load"));
  expect(map.fitBounds).toHaveBeenCalledWith(
    [-109, 34, -104.99, 40.01],
    expect.objectContaining({ duration: 0, maxZoom: 12 }),
  );
  const data = [...sources.values()];
  rerender(
    <MapWorkspace
      {...p}
      inspecting
      selectedCheckpoint={p.routes[0].checkpoints[1]}
    />,
  );
  fireEvent.click(screen.getByRole("tab", { name: "Risk" }));
  rerender(
    <MapWorkspace
      {...p}
      inspecting
      selectedCheckpoint={p.routes[0].checkpoints[2]}
    />,
  );
  expect([...sources.values()][0]).toBe(data[0]);
  expect([...sources.values()][1]).toBe(data[1]);
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
  rerender(<MapWorkspace {...p} selectedRouteId="B" />);
  expect(layers.get(line)?.filter).toEqual(["==", ["get", "routeId"], "B"]);
  expect([...sources.values()][0]).toBe(data[0]);
  expect([...sources.values()][1]).toBe(data[1]);
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
  rerender(<MapWorkspace {...p} />);
  fireEvent.click(button("Fit selected route"));
  expect(map.fitBounds.mock.lastCall?.[0]).toEqual([
    -105.27, 39.74, -104.99, 40.01,
  ]);
  fireEvent.click(all);
  expect(map.fitBounds).toHaveBeenCalledTimes(3);
  rerender(<MapWorkspace {...p} routes={[...p.routes]} />);
  expect(map.fitBounds).toHaveBeenCalledTimes(4);
  expect([...sources.values()][0]).not.toBe(data[0]);
  expect([...sources.values()][1]).not.toBe(data[1]);
  expect(p.onRouteSelect).not.toHaveBeenCalled();
  expect(generateRoutes).not.toHaveBeenCalled();
});

it("hides only requested layers, restores defaults and returns keyboard focus without refitting", async () => {
  const user = userEvent.setup();
  render(<MapWorkspace {...props()} />);
  fireEvent.click(button("Load"));
  const data = sources.get("checkpoint-source");
  await user.click(button("Layers"));
  await user.click(screen.getByLabelText("Alternative routes"));
  expect(layers.get(other)?.layout.visibility).toBe("none");
  expect(layers.get(points)?.filter).toEqual(["==", ["get", "routeId"], "A"]);
  await user.click(screen.getByLabelText("Weather checkpoints"));
  expect(layers.get(points)?.layout.visibility).toBe("none");
  expect(interactive).toEqual([line]);
  await user.click(screen.getByLabelText("Risk legend"));
  expect(button("Show legend").getAttribute("aria-expanded")).toBe("false");
  await user.click(button("Reset layer visibility"));
  expect(interactive).toEqual([other, line, points]);
  expect(sources.get("checkpoint-source")).toBe(data);
  await user.keyboard("{Escape}");
  expect(document.activeElement).toBe(button("Layers"));
  expect(screen.queryByRole("checkbox")).toBeNull();
  await user.click(button("Hide legend"));
  await user.click(button("Show legend"));
  expect(generateRoutes).not.toHaveBeenCalled();
  expect(map.fitBounds).toHaveBeenCalledTimes(1);
});

it("prioritizes visible selected checkpoints, other points, selected lines and then alternatives", () => {
  const hit = (id: string, routeId: string) => ({
    layer: { id },
    properties: { routeId, checkpointId: "mid" },
  });
  const hits = [
    hit(other, "B"),
    hit(line, "A"),
    hit(points, "B"),
    hit(points, "A"),
  ];
  expect(pickFeature(hits, "A", true, true)).toMatchObject({
    routeId: "A",
    checkpointId: "mid",
  });
  expect(pickFeature(hits.slice(0, 3), "A", true, true)?.routeId).toBe("B");
  expect(pickFeature(hits, "A", true, false)).toMatchObject({
    routeId: "A",
    checkpointId: undefined,
  });
  expect(pickFeature([hits[0], hits[2]], "A", false, true)).toBeUndefined();
  expect(pickFeature([], "A", true, true)).toBeUndefined();
});

it("reports startup failures separately from tile failures and disables unavailable fits", () => {
  render(<MapWorkspace {...props()} routes={[]} />);
  expect(screen.getByRole("status").textContent).toMatch(/Loading/);
  fireEvent.click(button("WebGL error"));
  expect(screen.getByRole("alert").textContent).toMatch(/WebGL/);
  fireEvent.click(button("Retry map"));
  fireEvent.click(button("Style error"));
  expect(screen.getByRole("alert").textContent).toMatch(/style unavailable/);
  fireEvent.click(button("Retry map"));
  fireEvent.click(button("Load"));
  expect((button("Fit selected route") as HTMLButtonElement).disabled).toBe(
    true,
  );
  expect((button("Fit all routes") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(button("Tile error"));
  expect(screen.getByRole("status").textContent).toMatch(/Some map data/);
  fireEvent.click(button("Dismiss"));
  expect(screen.getByText(/Analyze a trip/)).toBeTruthy();
});

it("retains multipart risk geometry and route-scoped feature identities", () => {
  const routes = props().routes;
  for (const r of routes)
    r.risk_segments = [
      {
        id: "shared",
        route_id: r.id,
        start_checkpoint_id: "start",
        end_checkpoint_id: "mid",
        start_distance_meters: 0,
        end_distance_meters: 100,
        distance_meters: 100,
        distance_miles: 0.062,
        risk_level: "SEVERE",
        risk_score: 3,
        geometry: {
          type: "MultiLineString",
          coordinates: [r.geometry.coordinates],
        },
      },
    ];
  const roads = routeFeatures(routes).features;
  expect(roads[0].geometry).toBe(routes[0].risk_segments?.[0].geometry);
  expect(roads[0].properties?.color).toBe("#ef4444");
  expect(roads[0].id).not.toBe(roads[1].id);
  const dots = checkpointFeatures(routes).features;
  expect(dots).toHaveLength(2);
  expect(dots[0].id).not.toBe(dots[1].id);
  expect(dots[0].properties).not.toHaveProperty("selected");
});
