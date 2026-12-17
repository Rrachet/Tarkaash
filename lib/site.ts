/**
 * One codebase, two sites on one database:
 *   - live (www.tarkkash.com): real providers and customers only.
 *   - demo (NEXT_PUBLIC_SITE_MODE=demo): the sample marketplace, for showing the product. Never indexed.
 * Rows carry is_demo; the database keeps demo accounts and real staff on their own side (migration 0026).
 */
export const SITE_MODE: "live" | "demo" = process.env.NEXT_PUBLIC_SITE_MODE === "demo" ? "demo" : "live";

export function isDemoSite(): boolean {
  return SITE_MODE === "demo";
}

export const LIVE_URL = (process.env.NEXT_PUBLIC_LIVE_URL ?? "https://www.tarkkash.com").replace(/\/$/, "");
export const DEMO_URL = (process.env.NEXT_PUBLIC_DEMO_URL ?? "https://tarkkash-demo.vercel.app").replace(/\/$/, "");

/** Header the database reads to tag rows created from the demo site (see request_is_demo()). */
export const SITE_HEADERS: Record<string, string> = isDemoSite() ? { "x-tarkkash-site": "demo" } : {};

/** Shown when someone signs in on the wrong site. */
export function wrongSiteMessage(): string {
  return isDemoSite()
    ? `The demo only accepts demo accounts. To use your real account, sign in at ${LIVE_URL.replace(/^https?:\/\//, "")}.`
    : `That is a demo account. Demo accounts work only on the demo site: ${DEMO_URL.replace(/^https?:\/\//, "")}.`;
}

/** Shown when a visitor tries to send something from the demo site. */
export const DEMO_FORM_NOTICE = `This is the Tarkkash demo, so nothing was sent. To contact a real provider, use ${LIVE_URL.replace(/^https?:\/\//, "")}.`;

/** Whether an account belongs on this site: demo accounts on the demo site, real accounts on the live site. */
export function accountFitsSite(profileIsDemo: boolean | null | undefined): boolean {
  return Boolean(profileIsDemo) === isDemoSite();
}
