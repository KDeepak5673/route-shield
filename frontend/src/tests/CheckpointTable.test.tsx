import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CheckpointTable from "../components/checkpoints/CheckpointTable";
import { formatDateTime } from "../utils/formatters";
import { route } from "./fixtures";

afterEach(cleanup);
const trip = route("A");
function cells(index: number) {
  return within(screen.getAllByRole("row")[index])
    .getAllByRole("cell")
    .map((cell) => cell.textContent?.trim());
}

it("aligns point, mileage, UTC ETA, measurements, risk and availability with their headers", () => {
  render(<CheckpointTable route={trip} onInspect={vi.fn()} />);
  expect(
    screen.getAllByRole("columnheader").map((cell) => cell.textContent),
  ).toEqual([
    "Point",
    "Miles",
    "ETA (UTC)",
    "Wind (mph)",
    "Rain (in/hr)",
    "Snow (in/hr)",
    "Risk",
    "Weather availability",
  ]);
  expect(
    screen.getAllByRole("rowheader").map((cell) => cell.textContent),
  ).toEqual(["Origin", "CP 1", "Destination"]);
  expect(cells(2)).toEqual([
    "25",
    formatDateTime(trip.checkpoints[1].eta),
    "13.2",
    "0.123",
    "0.456",
    "High",
    "available",
  ]);
});

it("keeps measured zero distinct from missing and partial weather", () => {
  const partial = route("A");
  const mid = partial.checkpoints[1];
  if (!mid.weather) throw new Error("Missing weather fixture");
  partial.checkpoints[1] = {
    ...mid,
    weather: { ...mid.weather, status: "PARTIAL", rain_in_per_hour: null },
  };
  render(<CheckpointTable route={partial} onInspect={vi.fn()} />);
  expect(cells(1).slice(2, 5)).toEqual(["0.0", "0.000", "0.000"]);
  expect(cells(2).slice(2)).toEqual([
    "13.2",
    "N/A",
    "0.456",
    "High",
    "partial",
  ]);
  expect(cells(3).slice(2)).toEqual([
    "N/A",
    "N/A",
    "N/A",
    "Unknown",
    "unavailable",
  ]);
});

it("inspects a route-scoped checkpoint with the keyboard", async () => {
  const user = userEvent.setup();
  const inspect = vi.fn();
  render(<CheckpointTable route={trip} onInspect={inspect} />);
  screen.getByRole("button", { name: "Inspect CP 1" }).focus();
  await user.keyboard("{Enter}");
  expect(inspect).toHaveBeenCalledWith("A", "mid");
});
