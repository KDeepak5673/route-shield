import { afterEach, expect, it, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RenderBoundary from "../components/layout/RenderBoundary";
import { apiFailure, retryDelay } from "../utils/apiFailure";
import api from "../services/api";
import { searchLocations } from "../services/location.service";
import { generateRoutes } from "../services/route.service";
import CheckpointTableDialog from "../components/checkpoints/CheckpointTableDialog";
import { route, request } from "./fixtures";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function rejected(status: number, delay?: string) {
  return {
    isAxiosError: true,
    response: {
      status,
      headers: { "retry-after": delay },
      data: {
        departure_time: ["private diagnostics"],
        detail: "private diagnostics",
      },
    },
  };
}
it("distinguishes connectivity, timeout, validation, provider and internal errors without exposing server details", () => {
  expect(
    apiFailure({ isAxiosError: true, code: "ERR_NETWORK" }).message,
  ).toMatch(/connection/);
  expect(
    apiFailure({ isAxiosError: true, code: "ECONNABORTED" }).message,
  ).toMatch(/timed out/);
  expect(apiFailure(rejected(400))).toEqual({
    retryable: false,
    message: expect.stringContaining("UTC departure"),
  });
  expect(apiFailure(rejected(502)).message).toMatch(/provider/);
  expect(apiFailure(rejected(500)).message).toMatch(/server error/);
  for (const status of [400, 422, 429, 500, 502, 503])
    expect(apiFailure(rejected(status)).message).not.toContain("private");
});
it("honors HTTP dates and prevents changing queries from bypassing a provider rate limit", async () => {
  const now = Date.parse("2030-01-01T00:00:00Z");
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  expect(retryDelay(rejected(503, new Date(now + 9000).toUTCString()))).toBe(
    9000,
  );
  const get = vi
    .spyOn(api, "get")
    .mockRejectedValueOnce(rejected(429, "5"))
    .mockResolvedValueOnce({ data: { locations: [] } });
  await expect(searchLocations("Denver")).rejects.toBeDefined();
  await expect(searchLocations("Boulder")).rejects.toMatchObject({
    code: "RATE_LIMITED",
  });
  expect(get).toHaveBeenCalledTimes(1);
  clock.mockReturnValue(now + 5001);
  await expect(searchLocations("Boulder")).resolves.toEqual([]);
  expect(get).toHaveBeenCalledTimes(2);
});
it("rejects an unexpected successful HTTP body before replacing a valid trip", async () => {
  vi.spyOn(api, "post").mockResolvedValueOnce({ data: "<html>gateway</html>" });
  await expect(generateRoutes(request)).rejects.toThrow(
    "Invalid analysis response",
  );
});
it("isolates a rendering failure and recovers only on demand without resetting sibling input", async () => {
  const user = userEvent.setup();
  vi.spyOn(console, "error").mockImplementation(() => {});
  function View({ fail }: { fail: boolean }) {
    if (fail) throw new Error("private diagnostics");
    return <p>Map ready</p>;
  }
  const tree = (fail: boolean) => (
    <>
      <input aria-label="Trip" />
      <RenderBoundary area="map">
        <View fail={fail} />
      </RenderBoundary>
    </>
  );
  const { rerender } = render(tree(false));
  await user.type(screen.getByRole("textbox"), "Denver");
  rerender(tree(true));
  expect(screen.getByRole("alert").textContent).not.toContain("private");
  rerender(tree(false));
  await user.click(screen.getByRole("button", { name: "Reopen map" }));
  expect(screen.getByText("Map ready")).toBeTruthy();
  expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe(
    "Denver",
  );
});

it("keeps a failed deferred table inside its dialog and retries on demand", async () => {
  const user = userEvent.setup();
  vi.spyOn(console, "error").mockImplementation(() => {});
  const proto = HTMLDialogElement.prototype;
  proto.showModal ??= function () { this.open = true; };
  proto.close ??= function () { this.open = false; };
  vi.doMock("../components/checkpoints/CheckpointTable", () => {
    throw new Error("private module failure");
  });
  try {
    render(<CheckpointTableDialog route={route("A")} selectedCheckpointId={undefined} onInspect={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /Checkpoint details/ }));
    expect((await screen.findByRole("alert")).textContent).not.toContain("private");
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    vi.doUnmock("../components/checkpoints/CheckpointTable");
    await user.click(screen.getByRole("button", { name: "Reopen checkpoint table" }));
    expect(await screen.findByRole("table")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Close checkpoint table" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  } finally {
    vi.doUnmock("../components/checkpoints/CheckpointTable");
  }
});
