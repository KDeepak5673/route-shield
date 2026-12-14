import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  within,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { route, request, response } from "./fixtures";
import type { SuccessfulAnalysis } from "../hooks/useTripAnalysis";
import { useRouteSelection } from "../hooks/useRouteSelection";
import CheckpointInspector from "../components/checkpoints/CheckpointInspector";
import CheckpointTableDialog from "../components/checkpoints/CheckpointTableDialog";
import CheckpointPopup from "../components/map/CheckpointPopup";
import CheckpointWeatherDetails from "../components/weather/CheckpointWeatherDetails";
import CheckpointRiskDetails from "../components/risk/CheckpointRiskDetails";
import { formatDateTime } from "../utils/formatters";
vi.mock("react-map-gl/maplibre", () => ({
  useMap: () => ({}),
  Popup: ({
    children,
    onClose,
  }: {
    children: ReactNode;
    onClose: () => void;
  }) => (
    <div>
      {children}
      <button onClick={onClose}>Close popup</button>
    </div>
  ),
}));
let desktop = true;
beforeEach(() => {
  desktop = true;
  vi.stubGlobal("matchMedia", () =>
    Object.assign(new EventTarget(), { matches: desktop }),
  );
  const proto = HTMLDialogElement.prototype;
  if (!proto.showModal)
    proto.showModal = function () {
      this.open = true;
    };
  if (!proto.close)
    proto.close = function () {
      this.open = false;
    };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const button = (name: string) => screen.getByRole("button", { name });
const tab = (name: string) => screen.getByRole("tab", { name });
const data = (): SuccessfulAnalysis => ({
  request: { ...request },
  result: response(),
});
function Inspection({
  analysis,
  stale = false,
}: {
  analysis: SuccessfulAnalysis;
  stale?: boolean;
}) {
  const {
    selectedRoute: r,
    selectedCheckpoint: p,
    selectRoute,
    selectCheckpoint,
    clearCheckpoint,
    inspecting,
  } = useRouteSelection(analysis);
  if (!r) return null;
  return (
    <>
      <button onClick={() => selectRoute("A")}>Alternative</button>
      <button onClick={() => selectCheckpoint(r.id, "mid")}>Point</button>
      <CheckpointTableDialog
        route={r}
        selectedCheckpointId={p?.id}
        onInspect={(id, key) => selectCheckpoint(id, key, true)}
      />
      {p &&
        (inspecting ? (
          <CheckpointInspector
            route={r}
            point={p}
            stale={stale}
            weight={analysis.request.load_weight_lb}
            onClose={() => selectCheckpoint(r.id, p.id)}
            onNavigate={(id) => selectCheckpoint(r.id, id, true)}
          />
        ) : (
          <CheckpointPopup
            checkpoint={p}
            routeName={r.name}
            onClose={clearCheckpoint}
            onInspect={() => selectCheckpoint(r.id, p.id, true)}
          />
        ))}
    </>
  );
}
it("keeps the preview compact, opens keyboard tabs and dismisses back to the same checkpoint", async () => {
  const user = userEvent.setup();
  render(<Inspection analysis={data()} stale />);
  await user.click(button("Point"));
  const preview = screen.getByRole("region", { name: "Checkpoint preview" });
  expect(preview.textContent).toMatch(/Checkpoint 1.*Route B.*25 mi.*UTC/);
  expect(screen.queryByText("Wind speed")).toBeNull();
  await user.click(button("View checkpoint details"));
  expect(
    screen.queryByRole("region", { name: "Checkpoint preview" }),
  ).toBeNull();
  expect(tab("Weather").getAttribute("aria-selected")).toBe("true");
  expect(screen.getByText("13.2 mph")).toBeTruthy();
  tab("Weather").focus();
  await user.keyboard("{ArrowRight}");
  expect(document.activeElement).toBe(tab("Risk"));
  expect(screen.getByText("35,000 lb")).toBeTruthy();
  expect(screen.getByText(/previous analysis/)).toBeTruthy();
  expect(screen.getAllByText("Test condition")).toHaveLength(4);
  await user.keyboard("{End}");
  expect(
    screen.getByRole("tabpanel", { name: "Details" }).textContent,
  ).toContain("39.90000");
  expect(screen.getByText("Maneuver-based")).toBeTruthy();
  await user.keyboard("{Home}{ArrowLeft}");
  expect(document.activeElement).toBe(tab("Details"));
  await user.keyboard("{Escape}");
  expect(button("View checkpoint details")).toBeTruthy();
  await user.click(button("Close popup"));
  expect(screen.queryByText("Checkpoint 1")).toBeNull();
});
it("opens a named table, restores focus, navigates actual array order and reconciles reused IDs", async () => {
  const user = userEvent.setup();
  const first = data();
  const { rerender } = render(<Inspection analysis={first} />);
  const trigger = button("Checkpoint details (3)");
  await user.click(trigger);
  expect(
    screen.getByRole("dialog", { name: "Route checkpoints" }),
  ).toBeTruthy();
  await user.keyboard("{Escape}");
  expect(document.activeElement).toBe(trigger);
  await user.click(trigger);
  await user.click(button("Inspect CP 1"));
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(tab("Details"));
  await user.click(button("Previous"));
  expect(screen.getByRole("heading", { name: "Origin" })).toBeTruthy();
  expect((button("Previous") as HTMLButtonElement).disabled).toBe(true);
  await user.click(button("Next"));
  await user.click(button("Next"));
  expect(screen.getByRole("status").textContent).toContain("3 of 3");
  expect((button("Next") as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole("tabpanel", { name: "Details" })).toBeTruthy();
  rerender(<Inspection analysis={data()} />);
  expect(screen.queryByRole("tablist")).toBeNull();
  await user.click(trigger);
  await user.click(await screen.findByRole("button", { name: "Inspect Origin" }));
  await user.click(button("Alternative"));
  expect(screen.queryByRole("tablist")).toBeNull();
  expect(screen.queryByText("View checkpoint details")).toBeNull();
});
it("supports endpoint-only routes and topmost modal Escape", async () => {
  desktop = false;
  const a = data();
  a.result.routes[1].checkpoints.splice(1, 1);
  const user = userEvent.setup();
  render(<Inspection analysis={a} />);
  await user.click(button("Checkpoint details (2)"));
  await user.click(await screen.findByRole("button", { name: "Inspect Origin" }));
  expect(screen.getByRole("dialog", { name: "Origin" })).toBeTruthy();
  await user.click(button("Next"));
  const dialog = screen.getByRole("dialog", { name: "Destination" });
  expect(within(dialog).getByRole("status").textContent).toContain("2 of 2");
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(button("View checkpoint details")).toBeTruthy();
});
it("shows ETA sample, interval and retrieval independently and preserves zero precipitation", () => {
  const weather = route("B").checkpoints[0].weather!;
  const start = "2099-06-14T15:00:00Z",
    end = "2099-06-14T16:00:00Z",
    retrieved = "2099-06-14T14:00:00Z";
  const { rerender } = render(
    <CheckpointWeatherDetails
      weather={{
        ...weather,
        status: "PARTIAL",
        forecast_time: request.departure_time,
        forecast_hour_start: start,
        forecast_hour_end: end,
        fetched_at: retrieved,
        missing_fields: ["temperature_f"],
      }}
    />,
  );
  expect(screen.getAllByText("0.000 in/hr")).toHaveLength(2);
  for (const label of ["Temperature", "Wind gusts", "Condition"]) {
    expect(screen.getByText(label).nextElementSibling?.textContent).toBe("N/A");
  }
  expect(screen.getByText(/temperature f/)).toBeTruthy();
  for (const stamp of [start, end, retrieved, request.departure_time])
    expect(document.body.textContent).toContain(formatDateTime(stamp));
  rerender(
    <CheckpointWeatherDetails
      weather={{
        ...weather,
        status: "UNAVAILABLE",
        reason: "OUTSIDE_FORECAST_HORIZON",
      }}
    />,
  );
  expect(screen.getByText(/exceeds the available/)).toBeTruthy();
  expect(screen.queryByText("0.000 in/hr")).toBeNull();
  expect(screen.queryByText(/gust interval/)).toBeNull();
});
it("retains backend No Travel with incomplete data and distinguishes unknown from a missing assessment", () => {
  const risk = route("A").checkpoints[1].risk!;
  const { rerender } = render(
    <CheckpointRiskDetails
      weight={30000}
      risk={{
        ...risk,
        level: "NO_TRAVEL",
        known_max: "NO_TRAVEL",
        score: 4,
        data_complete: false,
        missing_fields: ["snow_in_per_hour"],
        hazards: {
          ...risk.hazards,
          wind: {
            level: "NO_TRAVEL",
            score: 4,
            reason: "Backend load-specific warning",
          },
        },
      }}
    />,
  );
  expect(screen.getByText("No Travel hazard")).toBeTruthy();
  expect(screen.getByText("Backend load-specific warning")).toBeTruthy();
  expect(screen.getByText(/snow in per hour/)).toBeTruthy();
  expect(screen.getByText("30,000 lb")).toBeTruthy();
  rerender(
    <CheckpointRiskDetails
      weight={40000}
      risk={{ ...risk, level: "UNKNOWN", score: null, data_complete: false }}
    />,
  );
  expect(screen.getByText("Unknown")).toBeTruthy();
  expect(screen.getByText("N/A")).toBeTruthy();
  expect(screen.getByText("40,000 lb")).toBeTruthy();
  rerender(<CheckpointRiskDetails />);
  expect(screen.getByText("Risk assessment unavailable.")).toBeTruthy();
  expect(screen.queryByText("Low")).toBeNull();
});
