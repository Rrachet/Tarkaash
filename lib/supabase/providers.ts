import { env } from "@/lib/env";
import { isDemoSite } from "@/lib/site";

/**
 * Whether Google sign-in is switched on in Supabase (Authentication → Sign In / Providers → Google).
 * Read from Supabase's public auth settings and cached for 5 minutes, so the button appears on its own
 * shortly after the provider is enabled. Any failure counts as "off" so visitors never hit a dead button.
 * Set GOOGLE_SIGNIN=off to hide the button even while the provider is enabled (e.g. while the Google
 * Cloud OAuth client is still being configured).
 */
export async function googleSignInEnabled(): Promise<boolean> {
  if (process.env.GOOGLE_SIGNIN === "off" || isDemoSite()) return false;
  try {
    const res = await fetch(`${env.supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: env.supabaseKey },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { external?: Record<string, boolean> };
    return data.external?.google === true;
  } catch {
    return false;
  }
}
