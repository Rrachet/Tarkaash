import { env } from "@/lib/env";

/**
 * Whether Google sign-in is switched on in Supabase (Authentication → Sign In / Providers → Google).
 * Read from Supabase's public auth settings and cached for 5 minutes, so the button appears on its own
 * shortly after the provider is enabled. Any failure counts as "off" so visitors never hit a dead button.
 */
export async function googleSignInEnabled(): Promise<boolean> {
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
