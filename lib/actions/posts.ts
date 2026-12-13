"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { friendlyError, fail, type ActionResult } from "@/lib/errors";

const imageUrl = z.string().url().max(500).refine(
  (u) => u.startsWith(`${env.supabaseUrl}/storage/v1/object/public/vendor-media/`),
  "Upload photos with the photo button.",
);

const postSchema = z.object({
  vendorId: z.string().uuid(),
  title: z.string().trim().min(3, "Add a headline (at least 3 characters).").max(120, "Keep the headline under 120 characters."),
  body: z.string().trim().max(1500, "Keep the caption under 1,500 characters.").optional(),
  images: z.array(imageUrl).max(4, "Add up to 4 photos."),
});
export type PostInput = z.infer<typeof postSchema>;

function revalidatePosts() {
  revalidatePath("/vendor/posts");
  revalidatePath("/admin/moderation");
  revalidatePath("/posts");
}

/** New post. It waits for the Tarkkash team (30-minute promise) before it appears in the feed. */
export async function createPost(input: PostInput): Promise<ActionResult<{ id: string; dueAt: string | null; live: boolean }>> {
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) {
    const errs: Record<string, string> = {};
    for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
    return fail(Object.values(errs)[0] ?? "Please check the post.", errs);
  }
  const p = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from("vendor_updates")
    .insert({ vendor_id: p.vendorId, title: p.title, body: p.body || null, image_urls: p.images })
    .select("id, approval_due_at, moderation").single();
  if (error) return fail(friendlyError(error));
  revalidatePosts();
  return { ok: true, data: { id: data.id, dueAt: data.approval_due_at, live: data.moderation === "approved" } };
}

export async function deletePost(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return fail("Post not found.");
  const supabase = await createClient();
  const { error, count } = await supabase.from("vendor_updates").delete({ count: "exact" }).eq("id", id);
  if (error) return fail(friendlyError(error));
  if (!count) return fail("Post not found.");
  revalidatePosts();
  return { ok: true, data: undefined };
}

export async function togglePostUpvote(id: string): Promise<ActionResult<{ upvoted: boolean; count: number }>> {
  if (!z.string().uuid().safeParse(id).success) return fail("Post not found.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Please sign in to upvote.");
  const { data, error } = await supabase.rpc("toggle_post_upvote", { p_post: id });
  if (error) return fail(friendlyError(error));
  const r = data as { upvoted: boolean; count: number };
  return { ok: true, data: { upvoted: r.upvoted, count: r.count } };
}
