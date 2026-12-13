import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useTripPlanner } from "../hooks/useTripPlanner";
import { useTripAnalysis } from "../hooks/useTripAnalysis";
import TripPlanner from "../components/trip/TripPlanner";
import { searchLocations } from "../services/location.service";
import { generateRoutes } from "../services/route.service";
import { request, response } from "./fixtures";
import type { Location, RouteResponse } from "../types/route.types";

vi.mock("../services/location.service", () => ({ searchLocations: vi.fn() }));
vi.mock("../services/route.service", () => ({ generateRoutes: vi.fn() }));

const denver = {
  ...request.origin,
  id: "here:den",
  title: "Denver",
  state: "Colorado",
  country: "United States",
};
const boulder = {
  ...request.destination,
  id: "here:bou",
  city: "Boulder",
  state: "Colorado",
};
const search = vi.mocked(searchLocations);
const analyze = vi.mocked(generateRoutes);

function Planner() {
  const planner = useTripPlanner();
  const [expanded, setExpanded] = useState(true);
  const state = useTripAnalysis(planner.matchesRequest);
  return (
    <TripPlanner
      planner={planner}
      expanded={expanded}
      onToggle={() => setExpanded(!expanded)}
      isPending={state.isPending}
      onAnalyze={state.analyze}
      failure={state.failure}
      pendingRequest={state.pendingRequest}
      analyzedRequest={state.analysis?.request}
      isStale={state.isStale}
    />
  );
}

function setup(cached = true) {
  const client = new QueryClient();
  if (cached) {
    client.setQueryData(["locations", "Den"], [denver, boulder]);
    client.setQueryData(["locations", "Bou"], [boulder]);
  }
  render(
    <QueryClientProvider client={client}>
      <Planner />
    </QueryClientProvider>,
  );
  const user = userEvent.setup();
  const origin = screen.getByRole<HTMLInputElement>("combobox", {
    name: "Origin",
  });
  const destination = screen.getByRole<HTMLInputElement>("combobox", {
    name: "Destination",
  });
  const weight = screen.getByRole<HTMLInputElement>("spinbutton");
  return { user, origin, destination, weight };
}

const button = (name: string) => screen.getByRole("button", { name });
const option = (name: RegExp) => screen.findByRole("option", { name });
function change(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
}
async function endpoints() {
  const fields = setup();
  const { user, origin, destination } = fields;
  await user.type(origin, "Den");
  await option(/Denver/);
  await user.keyboard("{ArrowDown}{Enter}");
  await user.type(destination, "Bou");
  await user.click(await option(/Boulder/));
  return fields;
}
beforeEach(() => {
  search.mockResolvedValue([denver, boulder]);
  analyze.mockResolvedValue(response());
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("links unique comboboxes to their options and supports arrows, Escape, reopen, Enter and Tab", async () => {
  const { user, origin, destination } = setup();
  expect(origin.id).not.toBe(destination.id);
  expect(origin.getAttribute("aria-autocomplete")).toBe("list");
  await user.type(origin, "Den");
  const first = await option(/Denver/);
  const second = await option(/Boulder/);
  expect(screen.getByRole("listbox").id).toBe(
    origin.getAttribute("aria-controls"),
  );
  expect(origin.getAttribute("aria-expanded")).toBe("true");
  expect(destination.getAttribute("aria-expanded")).toBe("false");
  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(origin.getAttribute("aria-activedescendant")).toBe(second.id);
  expect(second.getAttribute("aria-selected")).toBe("true");
  await user.keyboard("{ArrowUp}");
  expect(origin.getAttribute("aria-activedescendant")).toBe(first.id);
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(origin.value).toBe("Den");
  await user.keyboard("{ArrowDown}{Enter}");
  expect(document.activeElement).toBe(origin);
  expect(origin.value).toBe(denver.name);
  expect(origin.hasAttribute("aria-activedescendant")).toBe(false);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(analyze).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  expect(origin.value).toBe(denver.name);
  await user.tab();
  expect(document.activeElement).toBe(button("Clear Origin"));
  expect(search).not.toHaveBeenCalled();
});

it("debounces, cancels outdated queries and ignores a late result after typing a new query", async () => {
  vi.useFakeTimers();
  let finish: (data: Location[]) => void = () => {};
  search
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce([boulder]);
  const { origin } = setup(false);
  const tick = async (ms: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  change(origin, "");
  change(origin, "De");
  await tick(400);
  expect(search).not.toHaveBeenCalled();
  change(origin, "Den");
  await tick(150);
  change(origin, "Denv");
  await tick(299);
  expect(search).not.toHaveBeenCalled();
  await tick(1);
  expect(search).toHaveBeenCalledTimes(1);
  expect(search.mock.calls[0][0]).toBe("Denv");
  change(origin, "Bou");
  expect(search.mock.calls[0][1]?.aborted).toBe(true);
  await tick(300);
  await tick(30);
  expect(screen.getByRole("option").textContent).toContain("Boulder");
  finish([denver]);
  await tick(500);
  expect(screen.getByRole("option").textContent).toContain("Boulder");
  expect(search).toHaveBeenCalledTimes(2);
});

it("distinguishes no matches and provider failure without retrying or sharing suggestions between fields", async () => {
  search
    .mockResolvedValueOnce([])
    .mockRejectedValueOnce(new Error("Provider unavailable"));
  const { user, origin, destination } = setup(false);
  await user.type(origin, "XYZ");
  await screen.findByText(/No matching locations/);
  await user.type(destination, "ABC");
  await screen.findByText(/Location search failed/);
  expect(screen.queryByText(/No matching locations/)).toBeNull();
  expect(origin.value).toBe("XYZ");
  expect(destination.value).toBe("ABC");
  expect(search).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("option")).toBeNull();
});

it("submits complete swapped keyboard and pointer selections, UTC, zero weight and a numeric interval", async () => {
  const { user, origin, destination, weight } = await endpoints();
  await user.click(button("Swap origin and destination"));
  expect(origin.value).toBe("Boulder");
  expect(destination.value).toBe("Denver");
  expect(analyze).not.toHaveBeenCalled();
  change(screen.getByLabelText(/Departure/), "2099-06-14T15:07");
  await user.clear(weight);
  await user.type(weight, "0");
  await user.click(screen.getByRole("radio", { name: "10 mi" }));
  await user.keyboard("{ArrowRight}{ArrowRight}");
  expect(
    screen.getByRole("radio", { name: "50 mi", checked: true }),
  ).toBeTruthy();
  await user.click(button("Analyze routes"));
  await waitFor(() => expect(analyze).toHaveBeenCalledTimes(1));
  expect(analyze.mock.calls[0][0]).toEqual({
    ...request,
    origin: boulder,
    destination: denver,
    load_weight_lb: 0,
    checkpoint_interval_miles: 50,
  });
  expect(search).not.toHaveBeenCalled();
});

it("rejects edited and cleared locations and missing cargo, with focus and associated field errors", async () => {
  const { user, origin, destination, weight } = await endpoints();
  await user.type(origin, "X");
  await user.keyboard("{Backspace}{Escape}");
  expect(origin.value).toBe("Denver");
  await user.click(button("Clear Destination"));
  expect(destination.value).toBe("");
  await user.clear(weight);
  await user.click(button("Analyze routes"));
  expect(document.activeElement).toBe(origin);
  expect(screen.getByRole("alert").textContent).toContain(
    "3 highlighted fields",
  );
  for (const field of [origin, destination, weight]) {
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(
      document.getElementById(field.getAttribute("aria-describedby") ?? "")
        ?.textContent,
    ).toBeTruthy();
  }
  expect(analyze).not.toHaveBeenCalled();
});

it("keeps submitted and edited summaries distinct and blocks duplicate pending submissions", async () => {
  let finish: (data: RouteResponse) => void = () => {};
  analyze.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const { user, weight } = await endpoints();
  await user.click(button("Collapse"));
  expect(screen.getByText("Trip draft")).toBeTruthy();
  await user.click(button("Edit trip"));
  change(weight, "30000.01");
  await user.dblClick(button("Analyze routes"));
  expect(button("Analyzing routes...").matches(":disabled")).toBe(true);
  expect(analyze).toHaveBeenCalledTimes(1);
  expect(analyze.mock.calls[0][0].load_weight_lb).toBe(30000.01);
  await user.click(button("Collapse"));
  expect(
    screen.getByRole("region", { name: "Trip planner" }).textContent,
  ).toContain("Analyzing routes...");
  finish(response());
  await screen.findByText("Analyzed trip");
  expect(screen.getByText(/30000.01 lb/)).toBeTruthy();
  await user.click(button("Edit trip"));
  change(weight, "40000");
  await user.click(button("Collapse"));
  expect(screen.getByText("Edited draft")).toBeTruthy();
  expect(screen.getByText(/40000 lb/)).toBeTruthy();
  expect(screen.getByText(/Trip changed/)).toBeTruthy();
  await user.click(button("Edit trip"));
  expect(weight.value).toBe("40000");
  expect(analyze).toHaveBeenCalledTimes(1);
});
it("dismisses on outside focus, reopens cached options and resets the active option on query changes", async () => {
  const { user, origin, destination } = setup();
  await user.type(origin, "Den");
  await option(/Denver/);
  await user.keyboard("{ArrowDown}");
  await user.click(destination);
  expect(screen.queryByRole("listbox")).toBeNull();
  await user.click(origin);
  await option(/Denver/);
  expect(origin.hasAttribute("aria-activedescendant")).toBe(false);
  await user.keyboard("{ArrowDown}");
  change(origin, "Bou");
  expect(origin.hasAttribute("aria-activedescendant")).toBe(false);
  await option(/Boulder/);
  expect(screen.queryByRole("option", { name: /Denver/ })).toBeNull();
  expect(search).not.toHaveBeenCalled();
});

it("focuses an invalid departure and preserves fractional pounds above 40000 when corrected", async () => {
  const { user, weight } = await endpoints();
  const departure = screen.getByLabelText(/Departure/);
  change(departure, "2000-01-01T00:00");
  await user.click(button("Analyze routes"));
  expect(document.activeElement).toBe(departure);
  expect(screen.getByText(/valid future departure/).id).toBe(
    departure.getAttribute("aria-describedby"),
  );
  expect(analyze).not.toHaveBeenCalled();
  change(departure, "2099-11-07T01:30");
  change(weight, "40000.001");
  await user.click(button("Analyze routes"));
  await waitFor(() => expect(analyze).toHaveBeenCalledTimes(1));
  expect(analyze.mock.calls[0][0]).toMatchObject({
    departure_time: "2099-11-07T01:30:00.000Z",
    load_weight_lb: 40000.001,
  });
});

it("focuses a rejected submission, names invalid fields safely and offers only draft correction", async () => {
  const { user } = await endpoints();
  analyze.mockRejectedValueOnce({
    isAxiosError: true,
    response: {
      status: 400,
      data: { load_weight_lb: ["private diagnostics"] },
    },
  });
  await user.click(button("Analyze routes"));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("cargo weight");
  expect(alert.textContent).not.toContain("private");
  expect(
    screen.queryByRole("button", { name: "Retry submitted trip" }),
  ).toBeNull();
  expect(button("Analyze current draft")).toBeTruthy();
  expect(document.activeElement).toBe(alert);
  expect(analyze).toHaveBeenCalledTimes(1);
});
