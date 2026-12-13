import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTripAnalysis } from "../hooks/useTripAnalysis";
import { useTripPlanner } from "../hooks/useTripPlanner";
import { useRouteSelection } from "../hooks/useRouteSelection";
import { generateRoutes } from "../services/route.service";
import type { RouteResponse } from "../types/route.types";
import { request, response } from "./fixtures";

vi.mock("../services/route.service", () => ({ generateRoutes: vi.fn() }));
const generate = vi.mocked(generateRoutes);
afterEach(() => {
  cleanup();
  generate.mockReset();
});

function deferredResponse() {
  let resolve: (value: RouteResponse) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<RouteResponse>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}

function setup() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const { result } = renderHook(
    () => {
      const draft = useTripPlanner();
      const state = useTripAnalysis(draft.matchesRequest);
      const selection = useRouteSelection(state.analysis);
      return { draft, ...state, ...selection };
    },
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  act(() => {
    result.current.draft.setOrigin(request.origin);
    result.current.draft.setDestination(request.destination);
    result.current.draft.setDeparture(request.departure_time.slice(0, 16));
  });
  return result;
}

it("submits once, snapshots mutation variables and flags edits during flight until reverted", async () => {
  const pending = deferredResponse();
  generate.mockReturnValueOnce(pending.promise);
  const state = setup();
  const input = structuredClone(request);
  act(() => {
    state.current.analyze(input);
    state.current.analyze(input);
  });
  input.origin.lat = 0;
  await waitFor(() => expect(state.current.isPending).toBe(true));
  expect(generate).toHaveBeenCalledTimes(1);
  act(() => state.current.draft.setWeight("500"));
  pending.resolve(response());
  await waitFor(() => expect(state.current.analysis?.request).toEqual(request));
  expect(state.current.analysis?.request).toBe(generate.mock.calls[0][0]);
  expect(Object.isFrozen(state.current.analysis?.request.origin)).toBe(true);
  expect(state.current.isStale).toBe(true);
  act(() => state.current.draft.setWeight("35000"));
  expect(state.current.isStale).toBe(false);
  act(() => state.current.draft.setInterval(10));
  expect(state.current.isStale).toBe(true);
});

it("retains the previous success and selection during pending and after failure", async () => {
  const pending = deferredResponse();
  generate
    .mockResolvedValueOnce(response())
    .mockReturnValueOnce(pending.promise);
  const state = setup();
  act(() => state.current.analyze(request));
  await waitFor(() => expect(state.current.analysis).toBeTruthy());
  const previous = state.current.analysis;
  act(() => state.current.selectCheckpoint("A", "end"));
  act(() => state.current.analyze({ ...request, load_weight_lb: 500 }));
  await waitFor(() => expect(state.current.isPending).toBe(true));
  expect(state.current.analysis).toBe(previous);
  const error = new Error("Timeout");
  pending.reject(error);
  await waitFor(() => expect(state.current.error).toBe(error));
  expect(state.current.analysis).toBe(previous);
  expect(state.current.selectedCheckpoint?.id).toBe("end");
});

it("selects the recommended route and clears checkpoints on route changes and fresh successes with reused IDs", async () => {
  const first = response(),
    next = response();
  generate.mockResolvedValueOnce(first).mockResolvedValueOnce(next);
  const state = setup();
  act(() => state.current.analyze(request));
  await waitFor(() => expect(state.current.selectedRouteId).toBe("B"));
  act(() => state.current.selectCheckpoint("B", "mid"));
  expect(state.current.selectedCheckpoint?.id).toBe("mid");
  act(() => state.current.selectRoute("A"));
  expect(state.current.selectedRouteId).toBe("A");
  expect(state.current.selectedCheckpoint).toBeUndefined();
  expect(
    state.current.analysis?.result.recommendation?.recommended_route_id,
  ).toBe("B");
  act(() => state.current.selectRoute("B"));
  expect(state.current.selectedCheckpoint).toBeUndefined();
  act(() => state.current.selectCheckpoint("A", "start"));
  expect(state.current.selectedRouteId).toBe("A");
  act(() => state.current.analyze(request));
  await waitFor(() => expect(state.current.analysis?.result).toBe(next));
  expect(state.current.selectedRouteId).toBe("B");
  expect(state.current.selectedCheckpoint).toBeUndefined();
  act(() => state.current.selectRoute("A"));
  expect(state.current.selectedCheckpoint).toBeUndefined();
});

it("falls back to the first route for inspection and clears selection for an empty result", () => {
  const data = response();
  if (!data.recommendation) throw new Error("Missing recommendation");
  data.recommendation.status = "NO_ELIGIBLE_ROUTE";
  data.recommendation.recommended_route_id = null;
  const { result, rerender } = renderHook((value) => useRouteSelection(value), {
    initialProps: { request, result: data },
  });
  expect(result.current.selectedRouteId).toBe("A");
  rerender({
    request: { ...request },
    result: { ...data, routes: [], route_count: 0 },
  });
  expect(result.current.selectedRoute).toBeUndefined();
  expect(result.current.selectedRouteId).toBeNull();
});

it("clears a selected checkpoint on the same recommended route after identical resubmission", async () => {
  const data = response();
  generate.mockResolvedValue(data);
  const state = setup();
  act(() => state.current.analyze(request));
  await waitFor(() => expect(state.current.selectedRouteId).toBe("B"));
  act(() => state.current.selectCheckpoint("B", "mid"));
  expect(state.current.selectedCheckpoint?.id).toBe("mid");
  const previous = state.current.analysis;
  act(() => state.current.analyze(request));
  await waitFor(() => expect(state.current.analysis).not.toBe(previous));
  expect(state.current.selectedRouteId).toBe("B");
  expect(state.current.selectedCheckpoint).toBeUndefined();
});

it("retries exactly the failed frozen submission once and reconciles checkpoint selection only on success", async () => {
  const state = setup();
  const replacement = response();
  generate
    .mockResolvedValueOnce(response())
    .mockRejectedValueOnce({ isAxiosError: true, code: "ETIMEDOUT" })
    .mockResolvedValueOnce(replacement);
  act(() => state.current.analyze(request));
  await waitFor(() => expect(state.current.selectedRouteId).toBe("B"));
  act(() => state.current.selectCheckpoint("A", "mid", true));
  act(() => state.current.analyze({ ...request, load_weight_lb: 40000 }));
  await waitFor(() => expect(state.current.failure?.retry).toBeDefined());
  act(() => state.current.draft.setWeight("42000"));
  expect(state.current.analysis?.request.load_weight_lb).toBe(35000);
  expect(state.current.inspecting).toBe(true);
  act(() => {
    state.current.failure?.retry?.();
    state.current.failure?.retry?.();
  });
  await waitFor(() => expect(state.current.analysis?.result).toBe(replacement));
  expect(generate).toHaveBeenCalledTimes(3);
  expect(generate.mock.calls[2][0]).toBe(generate.mock.calls[1][0]);
  expect(state.current.analysis?.request.load_weight_lb).toBe(40000);
  expect(state.current.isStale).toBe(true);
  expect(state.current.selectedRouteId).toBe("B");
  expect(state.current.selectedCheckpoint).toBeUndefined();
});
it("blocks both retry and new submission during Retry-After", async () => {
  const state = setup();
  generate.mockRejectedValueOnce({
    isAxiosError: true,
    response: { status: 429, headers: { "retry-after": "60" } },
  });
  act(() => state.current.analyze(request));
  await waitFor(() =>
    expect(state.current.failure?.blockedUntil).toBeGreaterThan(Date.now()),
  );
  act(() => {
    state.current.failure?.retry?.();
    state.current.analyze({ ...request, load_weight_lb: 0 });
  });
  await act(async () => {
    await Promise.resolve();
  });
  expect(generate).toHaveBeenCalledTimes(1);
});
