import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RouteResults from "../components/layout/RouteResults";
import RecommendationTradeoffs from "../components/recommendation/RecommendationTradeoffs";
import RiskDistributionBar from "../components/risk/RiskDistributionBar";
import { useRouteSelection } from "../hooks/useRouteSelection";
import type { SuccessfulAnalysis } from "../hooks/useTripAnalysis";
import type { TripRecommendation } from "../types/recommendation.types";
import type { RiskLevel, RouteRiskSummary } from "../types/risk.types";
import type { TruckRoute } from "../types/route.types";
import { request, response, route } from "./fixtures";
import { RISK_CONFIG } from "../constants/risk.constants";
import { orderedRoutes } from "../utils/routePresentation";

afterEach(cleanup);
const zero = {
  LOW: 0,
  MODERATE: 0,
  HIGH: 0,
  SEVERE: 0,
  NO_TRAVEL: 0,
  UNKNOWN: 0,
};
function summary(level: RiskLevel): RouteRiskSummary {
  const miles = { ...zero, [level]: 30 };
  return {
    max_risk: level,
    max_known_risk: level,
    average_risk: level === "UNKNOWN" ? null : level === "LOW" ? 0 : 3,
    assessment_complete: level !== "UNKNOWN",
    has_no_travel: level === "NO_TRAVEL",
    has_unknown: level === "UNKNOWN",
    low_miles: miles.LOW,
    moderate_miles: miles.MODERATE,
    high_miles: miles.HIGH,
    severe_miles: miles.SEVERE,
    unknown_miles: miles.UNKNOWN,
    no_travel_miles: miles.NO_TRAVEL,
    risk_distribution: { ...zero, [level]: 100 },
    distance_miles_by_risk: miles,
    distance_meters_by_risk: { ...zero, [level]: 48280.32 },
    checkpoint_counts: { ...zero, [level]: 3 },
  };
}
function option(id: string, rank: number | null, level: RiskLevel): TruckRoute {
  return {
    ...route(id),
    description: "Road " + id,
    risk_summary: summary(level),
    recommendation: {
      eligible: rank !== null,
      rank,
      is_fastest: id === "C",
      is_fastest_eligible: id === "A",
      is_recommended: false,
      deciding_criterion: null,
      explanation: "Explanation for " + id,
      reasons:
        rank === null
          ? [{ code: "UNKNOWN_RISK", message: "Forecast incomplete on " + id }]
          : [],
    },
  };
}
const trip: TripRecommendation = {
  status: "RECOMMENDED",
  recommended_route_id: "B",
  fastest_route_id: "C",
  fastest_eligible_route_id: "A",
  eligible_route_count: 2,
  excluded_route_count: 1,
  ranked_route_ids: ["B", "A"],
  criteria: ["severe_miles", "high_miles", "average_risk", "duration_seconds"],
  deciding_criterion: "severe_miles",
  explanation: "B reduces Severe exposure.",
  extra_duration_seconds: 120,
  extra_duration_vs_fastest_overall_seconds: 300,
  severe_miles_saved: 12.5,
  high_miles_saved: -2,
  average_risk_reduction: 0.25,
};
function analysis(
  routes = [
    option("C", null, "UNKNOWN"),
    option("A", 2, "SEVERE"),
    option("B", 1, "HIGH"),
  ],
  overrides: Partial<TripRecommendation> = {},
): SuccessfulAnalysis {
  return {
    request: { ...request },
    result: {
      ...response(),
      routes,
      route_count: routes.length,
      recommendation: { ...trip, ...overrides },
    },
  };
}
function Results({
  data,
  showMap = vi.fn(),
  editTrip = vi.fn(),
  pending = false,
  failed = false,
  stale = false,
}: {
  data: SuccessfulAnalysis;
  showMap?: () => void;
  editTrip?: () => void;
  pending?: boolean;
  failed?: boolean;
  stale?: boolean;
}) {
  const selection = useRouteSelection(data);
  return (
    <RouteResults
      analysis={data}
      selection={selection}
      showMap={showMap}
      editTrip={editTrip}
      isPending={pending}
      isStale={stale}
      failed={failed}
    />
  );
}
const button = (name: string) => screen.getByRole("button", { name });
const card = (id: string) =>
  within(screen.getByRole("article", { name: "Route " + id }));

it("uses unique backend order and keeps the original order of exclusions without mutating routes", () => {
  const data = analysis();
  const routes = [...data.result.routes, option("D", null, "NO_TRAVEL")];
  Object.freeze(routes);
  expect(
    orderedRoutes(routes, {
      ...trip,
      ranked_route_ids: ["B", "missing", "B", "A"],
    }).map((r) => r.id),
  ).toEqual(["B", "A", "C", "D"]);
  render(<Results data={data} />);
  expect(
    screen.getAllByRole("article").map((el) => el.getAttribute("aria-label")),
  ).toEqual(["Route B", "Route A", "Route C"]);
  expect(card("B").getByText("Rank #1")).toBeTruthy();
  expect(card("C").queryByText(/Rank #/)).toBeNull();
  expect(card("B").getByText("Recommended")).toBeTruthy();
  expect(card("B").getByText("High", { selector: "span" })).toBeTruthy();
  expect(card("A").getByText("Severe", { selector: "span" })).toBeTruthy();
});

it("allows keyboard selection of excluded routes and restores the backend choice independently", async () => {
  const user = userEvent.setup(),
    showMap = vi.fn();
  render(<Results data={analysis()} showMap={showMap} />);
  const select = button("Select Route C");
  select.focus();
  await user.keyboard("{Enter}");
  expect(select.getAttribute("aria-pressed")).toBe("true");
  expect(button("Select Route B").getAttribute("aria-pressed")).toBe("false");
  expect(card("B").getByText("Recommended")).toBeTruthy();
  expect(card("C").getByText("Excluded")).toBeTruthy();
  expect(card("C").queryByText("Recommended")).toBeNull();
  await user.click(button("View recommended route"));
  expect(button("Select Route B").getAttribute("aria-pressed")).toBe("true");
  expect(showMap).toHaveBeenCalledTimes(2);
});

it("discloses route-specific coverage and notices without selecting, and resets only on a new result", async () => {
  const user = userEvent.setup(),
    showMap = vi.fn();
  const data = analysis();
  const routeA = data.result.routes[1];
  routeA.weather_coverage = {
    available_checkpoints: 1,
    partial_checkpoints: 1,
    unavailable_checkpoints: 1,
    total_checkpoints: 3,
    coverage_percent: 33.33,
  };
  routeA.notices = [
    { code: "ROAD", title: "Provider notice", severity: "warning" },
  ];
  const { rerender } = render(<Results data={data} showMap={showMap} />);
  const toggle = button("View route details for Route A");
  toggle.focus();
  await user.keyboard(" ");
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(
    document.getElementById(toggle.getAttribute("aria-controls") ?? "")?.hidden,
  ).toBe(false);
  expect(card("A").getByText("33.33%")).toBeTruthy();
  expect(
    card("A").getByText(/Available 1.*Partial 1.*Unavailable 1/),
  ).toBeTruthy();
  expect(card("A").getByText(/Provider notice/)).toBeTruthy();
  expect(button("Select Route B").getAttribute("aria-pressed")).toBe("true");
  expect(showMap).not.toHaveBeenCalled();
  await user.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  await user.click(toggle);
  rerender(<Results data={data} pending />);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  rerender(<Results data={analysis()} />);
  expect(
    button("View route details for Route A").getAttribute("aria-expanded"),
  ).toBe("false");
});

it("keeps fastest overall exclusions separate from signed fastest eligible differences", async () => {
  const user = userEvent.setup();
  render(<Results data={analysis()} />);
  expect(screen.getByText("Fewest Severe miles")).toBeTruthy();
  expect(screen.getByText(/Compared with Route A/)).toBeTruthy();
  for (const value of [
    "12.5 mi fewer",
    "2 mi additional",
    "0.25 lower",
    "0h 2m longer",
  ])
    expect(screen.getByText(value)).toBeTruthy();
  expect(
    screen.getByText(/fastest overall and excluded.*0h 5m longer/),
  ).toBeTruthy();
  await user.click(screen.getByText("Why Route C is excluded"));
  expect(screen.getByText("Forecast incomplete on C")).toBeTruthy();
});

it("keeps tiny changes directional and distinguishes zero from unavailable deltas", () => {
  const routes = analysis().result.routes;
  const { rerender } = render(
    <RecommendationTradeoffs
      routes={routes}
      recommendation={{
        ...trip,
        severe_miles_saved: -0.000001,
        high_miles_saved: 0.000004,
        average_risk_reduction: -0.0001,
        extra_duration_seconds: 8,
      }}
    />,
  );
  for (const value of [
    "<0.01 mi additional",
    "<0.01 mi fewer",
    "<0.001 higher",
    "8 sec longer",
  ])
    expect(screen.getByText(value)).toBeTruthy();
  rerender(
    <RecommendationTradeoffs
      routes={routes}
      recommendation={{
        ...trip,
        severe_miles_saved: 0,
        high_miles_saved: null,
        average_risk_reduction: 0,
        extra_duration_seconds: 0,
      }}
    />,
  );
  expect(screen.getAllByText("No change")).toHaveLength(2);
  expect(screen.getByText("N/A")).toBeTruthy();
  expect(screen.getByText("No additional travel time")).toBeTruthy();
  rerender(
    <RecommendationTradeoffs
      routes={routes}
      recommendation={{
        ...trip,
        severe_miles_saved: null,
        high_miles_saved: 0,
        average_risk_reduction: null,
        extra_duration_seconds: null,
      }}
    />,
  );
  expect(screen.getAllByText("N/A")).toHaveLength(3);
});

it("keeps No Travel, unknown risk, unfamiliar reasons and critical restrictions inspectable without a recommendation", async () => {
  const user = userEvent.setup();
  const blocked = option("X", null, "NO_TRAVEL");
  blocked.critical_violation = true;
  if (blocked.recommendation)
    blocked.recommendation.reasons = [
      { code: "NO_TRAVEL", message: "Travel prohibited" },
      { code: "CUSTOM", message: "<strong>Bridge closed</strong>" },
    ];
  render(
    <Results
      data={analysis([blocked, option("Y", null, "UNKNOWN")], {
        status: "NO_ELIGIBLE_ROUTE",
        recommended_route_id: null,
        eligible_route_count: 0,
        excluded_route_count: 2,
        ranked_route_ids: [],
        explanation: "All routes excluded.",
      })}
    />,
  );
  expect(screen.getByText("No eligible route")).toBeTruthy();
  expect(screen.queryByText(/Compared with/)).toBeNull();
  expect(
    card("X").getByText(/Critical routing restriction.*No Travel/),
  ).toBeTruthy();
  expect(card("Y").getByText("Unknown")).toBeTruthy();
  await user.click(button("View route details for Route X"));
  expect(card("X").getByText("<strong>Bridge closed</strong>")).toBeTruthy();
  expect(card("X").getByText("Explanation for X")).toBeTruthy();
  expect(card("X").getByText("Travel prohibited")).toBeTruthy();
  await user.click(button("Select Route Y"));
  expect(button("Select Route Y").getAttribute("aria-pressed")).toBe("true");
});

it("offers editing for empty results without comparison or cards", async () => {
  const editTrip = vi.fn();
  render(
    <Results
      editTrip={editTrip}
      data={analysis([], {
        status: "NO_ROUTES",
        recommended_route_id: null,
        explanation: "No roads found.",
      })}
    />,
  );
  expect(screen.queryByRole("article")).toBeNull();
  expect(screen.queryByText("Compare all routes")).toBeNull();
  expect(screen.getByText("No routes available")).toBeTruthy();
  await userEvent.setup().click(button("Return to trip planner"));
  expect(editTrip).toHaveBeenCalledOnce();
});

it("handles a single eligible route and unavailable metadata without inventing rankings", () => {
  const data = analysis([option("B", 1, "LOW")], {
    eligible_route_count: 1,
    excluded_route_count: 0,
    fastest_eligible_route_id: "B",
    fastest_route_id: "B",
    deciding_criterion: "only_eligible_route",
  });
  const { rerender } = render(<Results data={data} />);
  expect(screen.getByText("Only eligible route")).toBeTruthy();
  expect(screen.getByText("Also the fastest eligible route.")).toBeTruthy();
  expect(screen.queryByText("Severe exposure")).toBeNull();
  expect(card("B").getByText("0 / 4")).toBeTruthy();
  const missing = analysis([route("Z")]);
  delete missing.result.recommendation;
  rerender(<Results data={missing} />);
  expect(screen.getByText("Recommendation unavailable")).toBeTruthy();
  expect(card("Z").getByText("Risk distribution unavailable")).toBeTruthy();
  expect(card("Z").getAllByText("N/A").length).toBeGreaterThan(0);
  expect(card("Z").queryByText("Unknown")).toBeNull();
  expect(card("Z").queryByText(/Rank #/)).toBeNull();
});

it("renders supplied proportions and textual labels and refuses invalid totals or negative widths", () => {
  const risk = summary("UNKNOWN");
  risk.risk_distribution = { ...zero, HIGH: 25, NO_TRAVEL: 50, UNKNOWN: 25 };
  risk.distance_miles_by_risk = {
    ...zero,
    HIGH: 7.5,
    NO_TRAVEL: 15,
    UNKNOWN: 7.5,
  };
  const { rerender } = render(<RiskDistributionBar summary={risk} />);
  const bar = screen.getByRole("img", {
    name: /Low 0%.*High 25%.*No Travel 50%.*Unknown 25%/,
  });
  expect(
    Array.from(
      bar.children,
      (child) => child.getAttribute("style")?.split(";")[0],
    ),
  ).toEqual(["width: 25%", "width: 50%", "width: 25%"]);
  expect(bar.children[1]).toHaveProperty("title", "No Travel 50% (15 mi)");
  expect(bar.children[2]).toHaveProperty("title", "Unknown 25% (7.5 mi)");
  expect(RISK_CONFIG.UNKNOWN.color).not.toBe(RISK_CONFIG.LOW.color);
  for (const invalid of [
    { ...zero },
    { ...zero, LOW: 100, HIGH: -1, UNKNOWN: 1 },
    { ...zero, LOW: 101 },
    { ...zero, LOW: NaN },
  ]) {
    rerender(
      <RiskDistributionBar summary={{ ...risk, risk_distribution: invalid }} />,
    );
    expect(screen.getByText("Risk distribution unavailable")).toBeTruthy();
  }
});

it("keeps the selected alternative and submitted weight across edits, pending and failed retries", async () => {
  const data = analysis();
  const { rerender } = render(<Results data={data} />);
  await userEvent.setup().click(button("Select Route A"));
  for (const state of [{ stale: true }, { pending: true }, { failed: true }]) {
    rerender(<Results data={data} {...state} />);
    expect(screen.getByText(/Analyzed trip.*35000 lb/)).toBeTruthy();
    expect(button("Select Route A").getAttribute("aria-pressed")).toBe("true");
    expect(card("B").getByText("Recommended")).toBeTruthy();
  }
});

// jsdom only needs open/close for these assertions. Native focus containment
// and top-layer interaction are verified separately in Chrome.
async function openComparison() {
  const proto = HTMLDialogElement.prototype;
  if (!proto.showModal)
    proto.showModal = function () {
      this.open = true;
    };
  if (!proto.close)
    proto.close = function () {
      this.open = false;
    };
  const user = userEvent.setup();
  const trigger = screen.getByRole("button", { name: /Compare routes/ });
  await user.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Compare routes" });
  const panel = within(dialog);
  await panel.findByRole("table");
  function values(name: string) {
    const row = panel.getByRole("rowheader", { name }).closest("tr")!;
    return within(row)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);
  }
  return { user, trigger, panel, dialog, values };
}

it("restores comparison trigger focus after Escape and close without changing inspection", async () => {
  render(<Results data={analysis()} />);
  const { user, trigger, dialog, panel } = await openComparison();
  expect(document.activeElement).toBe(
    panel.getByRole("button", { name: "Close comparison" }),
  );
  await user.keyboard("{Escape}");
  expect(dialog.isConnected).toBe(false);
  expect(document.activeElement).toBe(trigger);
  await user.keyboard("{Enter}");
  await user.click(button("Close comparison"));
  expect(document.activeElement).toBe(trigger);
  expect(button("Select Route B").getAttribute("aria-pressed")).toBe("true");
});

it("aligns all four priority metrics to ranked columns followed by exclusions", async () => {
  const data = analysis();
  data.result.routes[0].duration_seconds = 1200;
  data.result.routes[1].duration_seconds = 1380;
  data.result.routes[2].duration_seconds = 1500;
  render(<Results data={data} />);
  const { panel, values } = await openComparison();
  expect(
    panel
      .getAllByRole("columnheader")
      .slice(1)
      .map((c) => c.getAttribute("aria-label")),
  ).toEqual(["Route B", "Route A", "Route C"]);
  expect(
    panel
      .getAllByRole("rowheader")
      .filter((header) => header.getAttribute("scope") === "row")
      .slice(1, 5)
      .map((c) => c.textContent),
  ).toEqual(["Severe miles", "High miles", "Average risk", "Travel duration"]);
  expect(values("Severe miles")).toEqual(["0 mi", "30 mi", "0 mi"]);
  expect(values("High miles")).toEqual(["30 mi", "0 mi", "0 mi"]);
  expect(values("Average risk")).toEqual(["3 / 4", "3 / 4", "N/A"]);
  expect(values("Travel duration")).toEqual(["0h 25m", "0h 23m", "0h 20m"]);
  expect(values("Route status")[2]).toMatch(/Excluded.*Fastest overall/);
  expect(values("Route status")[2]).not.toMatch(/Rank/);
  expect(values("Maximum risk")).toEqual(["High", "Severe", "Unknown"]);
  expect(values("Unknown distance")[2]).toBe("30 mi");
});

it("allows inspection of an excluded alternative without changing the recommendation", async () => {
  const showMap = vi.fn();
  render(<Results data={analysis()} showMap={showMap} />);
  const { user, panel, values } = await openComparison();
  const alternative = panel.getByRole("button", { name: "Select Route C" });
  await user.click(alternative);
  expect(alternative.getAttribute("aria-pressed")).toBe("true");
  expect(values("Route status")[0]).toContain("Recommended");
  expect(values("Route status")[2]).not.toContain("Recommended");
  expect(showMap).not.toHaveBeenCalled();
  await user.click(panel.getByRole("button", { name: "View on map" }));
  expect(showMap).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(button("Select Route C").getAttribute("aria-pressed")).toBe("true");
});

it("uses the backend decision and separate signed exposure and overall time baselines", async () => {
  render(<Results data={analysis()} />);
  const { user, panel } = await openComparison();
  await user.click(
    panel.getByText(/Why Route B is recommended.*Fewest Severe miles/),
  );
  expect(panel.getByText(/Compared with Route A/)).toBeTruthy();
  expect(panel.getByText("12.5 mi fewer")).toBeTruthy();
  expect(panel.getByText("2 mi additional")).toBeTruthy();
  expect(panel.getByText("0.25 lower")).toBeTruthy();
  expect(panel.getByText("0h 2m longer")).toBeTruthy();
  expect(
    panel.getByText(/fastest overall and excluded.*0h 5m longer/),
  ).toBeTruthy();
});

it("keeps restrictions and unfamiliar backend text inspectable when all routes are excluded", async () => {
  const restricted = option("X", null, "NO_TRAVEL");
  restricted.critical_violation = true;
  restricted.recommendation!.reasons = [
    { code: "NO_TRAVEL", message: "Road impassable" },
    { code: "OTHER", message: "<b>Detour</b>" },
  ];
  render(
    <Results
      data={analysis([restricted, option("Y", null, "UNKNOWN")], {
        status: "NO_ELIGIBLE_ROUTE",
        recommended_route_id: null,
        ranked_route_ids: [],
        eligible_route_count: 0,
        excluded_route_count: 2,
        explanation: "All excluded.",
      })}
    />,
  );
  const { values, panel } = await openComparison();
  expect(panel.getByText(/No eligible route/)).toBeTruthy();
  expect(panel.queryByText("Recommended")).toBeNull();
  expect(values("Maximum risk")).toEqual(["No Travel", "Unknown"]);
  expect(values("Route status")[0]).toMatch(
    /Critical routing restriction.*No Travel/,
  );
  expect(values("Exclusion reasons")[0]).toContain(
    "Road impassable<b>Detour</b>",
  );
  expect(values("Assessment")[1]).toBe("Incomplete");
});

it("distinguishes zero, missing and invalid values without inventing a second route", async () => {
  const one = route("Z");
  one.distance_miles = 0;
  one.duration_seconds = Number.NaN;
  const data = analysis([one]);
  delete data.result.recommendation;
  const { rerender } = render(<Results data={data} />);
  const { panel, values } = await openComparison();
  expect(panel.getByText(/Only one route/)).toBeTruthy();
  expect(values("Total distance")).toEqual(["0 mi"]);
  expect(values("Travel duration")).toEqual(["N/A"]);
  expect(values("Maximum risk")).toEqual(["N/A"]);
  expect(values("Risk distribution")).toEqual([
    "Risk distribution unavailable",
  ]);
  rerender(<Results data={analysis([], { status: "NO_ROUTES" })} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("button", { name: /Compare routes/ })).toBeNull();
  rerender(<Results data={analysis()} />);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("retains the analyzed snapshot during edits and retries and replaces columns after success", async () => {
  const data = analysis();
  const { rerender } = render(<Results data={data} stale />);
  const { panel, values } = await openComparison();
  expect(panel.getByText(/Denver.*Boulder/)).toBeTruthy();
  expect(panel.getByText(/UTC.*35,000 lb.*25 mi/)).toBeTruthy();
  expect(panel.getByRole("status").textContent).toContain("Trip changed");
  rerender(<Results data={data} pending />);
  expect(panel.getByRole("status").textContent).toContain("Updating");
  rerender(<Results data={data} failed />);
  expect(panel.getByRole("status").textContent).toContain("failed");
  expect(values("Route status")[0]).toContain("Recommended");
  const next = analysis([option("R", 1, "LOW")], {
    recommended_route_id: "R",
    ranked_route_ids: ["R"],
  });
  rerender(
    <Results
      data={{ ...next, request: { ...next.request, load_weight_lb: 0 } }}
    />,
  );
  expect(panel.getByText(/UTC.*0 lb/)).toBeTruthy();
  expect(panel.queryByRole("button", { name: "Select Route B" })).toBeNull();
  expect(
    panel
      .getByRole("button", { name: "Select Route R" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(panel.queryByRole("status")).toBeNull();
});
