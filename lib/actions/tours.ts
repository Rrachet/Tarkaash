"use server";

import { createClient } from "@/lib/supabase/server";
import { isTourKey } from "@/lib/content/tours";
import type { ActionResult } from "@/lib/errors";

/** Remember that the signed-in person finished or skipped a guided tour, so it doesn't open again. */
export async function markTourSeen(key: string): Promise<ActionResult> {
  if (!isTourKey(key)) return { ok: false, error: "Unknown tour." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  const { data } = await supabase.from("profiles").select("tours_seen").eq("id", user.id).single();
  const seen = data?.tours_seen ?? [];
  if (seen.includes(key)) return { ok: true, data: undefined };
  const { error } = await supabase.from("profiles").update({ tours_seen: [...seen, key] }).eq("id", user.id);
  if (error) return { ok: false, error: "Could not save." };
  return { ok: true, data: undefined };
}
