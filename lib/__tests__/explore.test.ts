import { describe, expect, it } from "vitest";
import { exploreHref, responseLabel, sortCards, weightedRating } from "@/lib/explore";
import { normalisePhone } from "@/lib/validation";
import type { VendorCardData } from "@/lib/data/public";

const card = (id: string, o: Partial<VendorCardData>): VendorCardData => ({
  id, slug: id, name: id, tagline: null, locality: null, city: "Hyderabad", avatar_url: null, cover_url: null,
  verification: "listed", is_demo: false, category: null, rating: null, fromPrice: null, serviceTitles: [],
  responseMinutes: null, completedOrders: 0, ...o,
});

describe("weightedRating", () => {
  it("does not let one perfect review beat many strong ones", () => {
    expect(weightedRating(5, 1)).toBeLessThan(weightedRating(4.8, 40));
  });
  it("approaches the real average as reviews grow", () => {
    expect(weightedRating(4.6, 1000)).toBeCloseTo(4.6, 1);
  });
});

describe("sortCards", () => {
  const cards = [
    card("a", { rating: { avg: 5, count: 1 }, fromPrice: 900, responseMinutes: 300 }),
    card("b", { rating: { avg: 4.8, count: 40 }, fromPrice: 400, responseMinutes: 30, verification: "verified" }),
    card("c", { fromPrice: null, responseMinutes: null }),
  ];
  it("top rated uses the weighted score", () => expect(sortCards(cards, "rating").map((c) => c.id)).toEqual(["b", "a", "c"]));
  it("most reviewed", () => expect(sortCards(cards, "reviews")[0].id).toBe("b"));
  it("fastest response puts unknown last", () => expect(sortCards(cards, "response").map((c) => c.id)).toEqual(["b", "a", "c"]));
  it("lowest price puts quote-only last", () => expect(sortCards(cards, "price").map((c) => c.id)).toEqual(["b", "a", "c"]));
  it("recommended puts verified first", () => expect(sortCards(cards)[0].id).toBe("b"));
  it("does not mutate the input", () => { sortCards(cards, "price"); expect(cards[0].id).toBe("a"); });
});

describe("exploreHref", () => {
  it("keeps filters and drops empties and page 1", () => {
    expect(exploreHref("/services", { q: "cake", locality: "", sort: "rating", page: "1" })).toBe("/services?q=cake&sort=rating");
  });
  it("applies a patch", () => {
    expect(exploreHref("/services/food-baking", { q: "cake", verified: "1" }, { q: undefined, page: "2" })).toBe("/services/food-baking?verified=1&page=2");
  });
});

describe("responseLabel", () => {
  it("buckets minutes", () => {
    expect(responseLabel(39)).toBe("within an hour");
    expect(responseLabel(150)).toBe("within a few hours");
    expect(responseLabel(600)).toBe("within a day");
    expect(responseLabel(2094)).toBe("within 2 days");
    expect(responseLabel(null)).toBeNull();
  });
});

describe("normalisePhone", () => {
  it.each([
    ["98765 43210", "+919876543210"],
    ["098765-43210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["+44 20 7946 0958", "+442079460958"],
  ])("%s → %s", (input, out) => expect(normalisePhone(input)).toBe(out));
});

describe("isFilteredView", () => {
  it("indexes only the plain list", async () => {
    const { isFilteredView } = await import("@/lib/explore");
    expect(isFilteredView({})).toBe(false);
    expect(isFilteredView({ page: "1" })).toBe(false);
    expect(isFilteredView({ q: "cake" })).toBe(true);
    expect(isFilteredView({ sort: "rating" })).toBe(true);
    expect(isFilteredView({ page: "2" })).toBe(true);
  });
});
