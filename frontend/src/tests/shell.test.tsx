import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Dashboard from "../pages/Dashboard";
import { generateRoutes } from "../services/route.service";
import { searchLocations } from "../services/location.service";
import { request, response } from "./fixtures";
import type { TruckRoute, Checkpoint } from "../types/route.types";

vi.mock("../components/map/MapView", () => ({
  default: ({
    selectedRouteId,
    selectedCheckpoint,
    routes,
  }: {
    selectedRouteId: string | null;
    selectedCheckpoint?: Checkpoint;
    routes: TruckRoute[];
  }) => (
    <div
      data-testid="map"
      data-route={selectedRouteId}
      data-point={selectedCheckpoint?.id}
      data-count={routes.length}
    />
  ),
}));
vi.mock("../services/route.service", () => ({ generateRoutes: vi.fn() }));
vi.mock("../services/location.service", () => ({ searchLocations: vi.fn() }));

let desktop = true;
const changes = new EventTarget();
function resize(wide: boolean) {
  desktop = wide;
  act(() => {
    changes.dispatchEvent(new Event("change"));
  });
}

beforeEach(() => {
  desktop = true;
  vi.stubGlobal("matchMedia", () =>
    Object.assign(changes, { matches: desktop }),
  );
  // jsdom does not implement native dialog modality on all supported versions.
  const proto = HTMLDialogElement.prototype;
  if (!proto.showModal)
    proto.showModal = function () {
      this.open = true;
    };
  if (!proto.close)
    proto.close = function () {
      this.open = false;
    };
  vi.mocked(generateRoutes).mockResolvedValue(response());
  vi.mocked(searchLocations).mockImplementation(async (q) =>
    q === "Den" ? [request.origin] : [request.destination],
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Dashboard />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}
const button = (name: RegExp) => screen.getByRole("button", { name });
const map = () => screen.getByTestId("map");

it("keeps the map and draft through desktop hide, reopen and independent planner collapse", async () => {
  const user = setup();
  const canvas = map();
  await user.type(screen.getByLabelText("Origin"), "TX");
  await user.click(screen.getByRole("radio", { name: "10 mi" }));
  await user.click(button(/Collapse/));
  expect(screen.getByText(/TX \(unselected\)/)).toBeTruthy();
  await user.click(button(/Hide trip/));
  expect(screen.queryByRole("complementary")).toBeNull();
  await user.click(button(/Open trip/));
  await user.click(button(/Edit trip/));
  expect(screen.getByDisplayValue("TX")).toBeTruthy();
  expect(screen.getByRole("radio", { name: "10 mi" }).matches(":checked")).toBe(
    true,
  );
  expect(map()).toBe(canvas);
  expect(generateRoutes).not.toHaveBeenCalled();
});

it("closes the modal through its close button and Escape, restoring focus", async () => {
  desktop = false;
  const user = setup();
  const trigger = button(/Open trip/);
  await user.click(trigger);
  expect(
    screen.getByRole("dialog", { name: "Trip planner and results" }),
  ).toBeTruthy();
  await user.click(button(/Close trip/));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(trigger);
  await user.click(trigger);
  const dialog = screen.getByRole("dialog");
  await user.keyboard("{Escape}");
  // Browsers dispatch cancel for Escape. jsdom may omit that default action.
  if (dialog.hasAttribute("open"))
    act(() => {
      dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it("reconciles an open drawer on desktop and keeps the planner draft across breakpoints", async () => {
  desktop = false;
  const user = setup();
  const canvas = map();
  await user.click(button(/Open trip/));
  await user.clear(screen.getByLabelText(/Cargo weight/i));
  await user.type(screen.getByLabelText(/Cargo weight/i), "42000");
  await user.click(button(/Collapse/));
  resize(true);
  expect(screen.getByText(/42000 lb/)).toBeTruthy();
  resize(false);
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(button(/Open trip/));
  await user.click(button(/Edit trip/));
  expect(screen.getByDisplayValue("42000")).toBeTruthy();
  expect(map()).toBe(canvas);
});

it("preserves selection, recommendation, checkpoints and stale results without resubmitting", async () => {
  const user = setup();
  const canvas = map();
  for (const [label, text, name] of [
    ["Origin", "Den", /Denver/],
    ["Destination", "Bou", /Boulder/],
  ] as const) {
    await user.type(screen.getByLabelText(label), text);
    await user.click(await screen.findByRole("option", { name }));
  }
  await user.click(button(/Analyze routes/));
  await screen.findByText("2 available routes");
  expect(canvas.dataset.route).toBe("B");
  await user.click(button(/^Select Route A$/));
  await user.click(screen.getByText(/Checkpoint details/));
  await user.click(await screen.findByRole("button", { name: /Inspect CP 1/ }));
  expect(screen.getByRole("tab", { name: "Weather" })).toBeTruthy();
  await user.click(button(/Close checkpoint inspector/));
  await user.click(screen.getByRole("radio", { name: "50 mi" }));
  await user.click(button(/Collapse/));
  await user.click(button(/Hide trip/));
  resize(false);
  await user.click(button(/Open trip/));
  const drawer = within(screen.getByRole("dialog"));
  expect(drawer.getByText(/Trip changed/)).toBeTruthy();
  expect(
    drawer.getByRole("heading", { name: "Route B", level: 2 }),
  ).toBeTruthy();
  expect(canvas.dataset.route).toBe("A");
  expect(canvas.dataset.point).toBe("mid");
  expect(canvas.dataset.count).toBe("2");
  await user.click(button(/Compare routes/));
  await user.click(button(/Close comparison/));
  expect(canvas.dataset.point).toBe("mid");
  await user.click(button(/Compare routes/));
  const comparison = within(
    screen.getByRole("dialog", { name: "Compare routes" }),
  );
  await user.click(await comparison.findByRole("button", { name: "Select Route B" }));
  expect(canvas.dataset.route).toBe("B");
  expect(canvas.dataset.point).toBeUndefined();
  await user.keyboard("{Escape}");
  await user.click(button(/Close trip/));
  resize(true);
  await user.click(button(/Open trip/));
  expect(screen.getByText(/Trip changed/)).toBeTruthy();
  expect(map()).toBe(canvas);
  expect(generateRoutes).toHaveBeenCalledTimes(1);
});
