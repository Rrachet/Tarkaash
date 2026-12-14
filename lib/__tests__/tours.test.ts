import { describe, expect, it } from "vitest";
import { TOURS, TOUR_KEYS, availableSteps, isTourKey } from "@/lib/content/tours";

describe("tours", () => {
  it("only accepts known tour keys", () => {
    expect(isTourKey("vendor")).toBe(true);
    expect(isTourKey("home")).toBe(true);
    expect(isTourKey("hack")).toBe(false);
    expect(isTourKey(null)).toBe(false);
    expect(isTourKey(["vendor"])).toBe(false);
  });

  it("keeps steps whose target or fallback exists, and steps without a target", () => {
    const steps = [
      { target: "a", title: "A", body: "a" },
      { target: "missing", title: "B", body: "b" },
      { target: "missing", fallback: "nav-toggle", title: "C", body: "c" },
      { title: "D", body: "d" },
    ];
    const on = new Set(["a", "nav-toggle"]);
    expect(availableSteps(steps, (t) => on.has(t)).map((s) => s.title)).toEqual(["A", "C", "D"]);
  });

  it("every tour has short, complete steps and the home tour ends with joining", () => {
    for (const key of TOUR_KEYS) {
      const t = TOURS[key];
      expect(t.steps.length).toBeGreaterThanOrEqual(3);
      expect(t.steps.length).toBeLessThanOrEqual(7);
      for (const s of t.steps) {
        expect(s.title.length).toBeGreaterThan(3);
        expect(s.body.length).toBeLessThan(220);
      }
    }
    expect(TOURS.home.finish).toBe("join");
    expect(TOURS.home.steps.at(-1)?.target).toBeUndefined();
  });
});
