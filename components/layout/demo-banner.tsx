import { isDemoSite, LIVE_URL } from "@/lib/site";

/** Shown on every page of the demo site so nobody mistakes the sample marketplace for the real one. */
export function DemoBanner() {
  if (!isDemoSite()) return null;
  return (
    <div role="note" className="relative z-[60] bg-gold px-4 py-2 text-center text-sm font-medium text-teal-deep">
      <span className="font-semibold">Demo site.</span> Businesses, reviews, orders and accounts here are samples, not real.{" "}
      <a href={LIVE_URL} className="whitespace-nowrap underline underline-offset-2">Go to the real Tarkkash →</a>
    </div>
  );
}
