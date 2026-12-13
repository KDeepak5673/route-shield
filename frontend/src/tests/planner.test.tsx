import { afterEach, expect, it } from "vitest";
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import LocationAutocomplete from "../components/trip/LocationAutocomplete";
import { useTripPlanner } from "../hooks/useTripPlanner";
import { request } from "./fixtures";

afterEach(cleanup);
function planner() {
  const { result } = renderHook(useTripPlanner);
  act(() => {
    result.current.setOrigin(request.origin);
    result.current.setDestination(request.destination);
    result.current.setDeparture("2099-06-14T15:07");
  });
  return result;
}

it("builds the exact UTC payload and swaps selected coordinates", () => {
  const draft = planner();
  act(() => {
    expect(draft.current.buildRequest()).toEqual(request);
  });
  act(() => draft.current.swapLocations());
  act(() => {
    expect(draft.current.buildRequest()).toEqual({
      ...request,
      origin: request.destination,
      destination: request.origin,
    });
  });
});

it("invalidates coordinates when the input text changes, even if the old name is restored", async () => {
  const user = userEvent.setup();
  const draft = planner();
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <LocationAutocomplete
        label="Origin"
        placeholder="Search"
        value={draft.current.origin}
        onChange={draft.current.setOrigin}
      />
    </QueryClientProvider>,
  );
  await user.clear(screen.getByLabelText("Origin"));
  expect(draft.current.origin).toBe("");
  act(() => draft.current.setOrigin(request.origin.name));
  act(() => {
    expect(draft.current.buildRequest()).toBeNull();
  });
  expect(draft.current.matchesRequest(request)).toBe(false);
});

it.each(["", "-1", "NaN", "Infinity", "1e999"])(
  "rejects invalid weight %s",
  (weight) => {
    const draft = planner();
    act(() => draft.current.setWeight(weight));
    act(() => {
      expect(draft.current.buildRequest()).toBeNull();
    });
    expect(draft.current.validationError).toMatch(/weight/);
  },
);

it.each(["", "invalid", "2000-01-01T00:00", "2099-02-30T15:07"])(
  "rejects invalid or past departure %s",
  (time) => {
    const draft = planner();
    act(() => draft.current.setDeparture(time));
    act(() => {
      expect(draft.current.buildRequest()).toBeNull();
    });
    expect(draft.current.validationError).toMatch(/departure/);
  },
);

it.each([
  { lat: 91 },
  { lng: -181 },
  { lat: NaN },
  { lng: Infinity },
  request.destination,
])("rejects invalid or identical coordinates %o", (coords) => {
  const draft = planner();
  act(() => draft.current.setOrigin({ ...request.origin, ...coords }));
  act(() => {
    expect(draft.current.buildRequest()).toBeNull();
  });
  expect(draft.current.validationError).toMatch(/origin/i);
});

it("rejects an unsupported interval at runtime", () => {
  const draft = planner();
  // @ts-expect-error Simulate a value outside the compile-time interval union.
  act(() => draft.current.setInterval(15));
  act(() => {
    expect(draft.current.buildRequest()).toBeNull();
  });
  expect(draft.current.validationError).toMatch(/interval/);
});
