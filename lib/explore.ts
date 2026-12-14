import type { VendorCardData } from "@/lib/data/public";

/** Bayesian-weighted rating so one 5★ review doesn't outrank forty 4.8★ reviews. */
export function weightedRating(avg: number, count: number, prior = 4.2, weight = 5): number {
  return (avg * count + prior * weight) / (count + weight);
}

export const EXPLORE_SORTS = {
  "": "Recommended",
  rating: "Top rated",
  reviews: "Most reviewed",
  response: "Fastest response",
  price: "Lowest price",
} as const;

export function sortCards(cards: VendorCardData[], sort?: string): VendorCardData[] {
  const score = (c: VendorCardData) => (c.rating ? weightedRating(c.rating.avg, c.rating.count) : 0);
  const out = [...cards];
  if (sort === "rating") out.sort((a, b) => score(b) - score(a));
  else if (sort === "reviews") out.sort((a, b) => (b.rating?.count ?? 0) - (a.rating?.count ?? 0) || score(b) - score(a));
  else if (sort === "response") out.sort((a, b) => (a.responseMinutes ?? Infinity) - (b.responseMinutes ?? Infinity));
  else if (sort === "price") out.sort((a, b) => (a.fromPrice ?? Infinity) - (b.fromPrice ?? Infinity));
  else out.sort((a, b) => Number(b.verification === "verified") - Number(a.verification === "verified") || score(b) - score(a));
  return out;
}

export type ExploreParams = { q?: string; locality?: string; sort?: string; verified?: string; page?: string };

export const EXPLORE_PAGE_SIZE = 24;

/** Build an explore URL, keeping the current filters and applying a patch (empty values are dropped). */
export function exploreHref(path: string, sp: ExploreParams, patch: Partial<ExploreParams> = {}): string {
  const p = new URLSearchParams();
  const merged = { q: sp.q, locality: sp.locality, sort: sp.sort, verified: sp.verified, page: sp.page, ...patch };
  for (const k of ["q", "locality", "sort", "verified", "page"] as const) {
    const v = merged[k];
    if (v && !(k === "page" && v === "1")) p.set(k, v);
  }
  const s = p.toString();
  return s ? `${path}?${s}` : path;
}

/** Human "usually replies within" label from a median in minutes. */
export function responseLabel(minutes: number | null): string | null {
  if (minutes === null || !Number.isFinite(minutes)) return null;
  if (minutes <= 60) return "within an hour";
  if (minutes <= 180) return "within a few hours";
  if (minutes <= 24 * 60) return "within a day";
  return `within ${Math.ceil(minutes / 1440)} days`;
}

/** Search results and re-sorted or filtered lists are for people, not search engines (the canonical stays on the base page). */
export function isFilteredView(sp: ExploreParams & { locality?: string }): boolean {
  return !!(sp.q || sp.sort || sp.verified || sp.locality || (sp.page && sp.page !== "1"));
}
