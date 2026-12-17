import { isDemoSite } from "@/lib/site";
import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type FeedPost = {
  id: string;
  title: string;
  body: string | null;
  images: string[];
  upvotes: number;
  publishedAt: string;
  vendor: { id: string; slug: string; name: string; avatar: string | null; locality: string | null; category: string | null; categorySlug: string | null };
};

export type FeedSort = "top" | "new";

const SELECT =
  "id, title, body, image_urls, upvote_count, published_at, created_at, vendors!inner(id, slug, name, avatar_url, locality, status, categories:primary_category_id(name, slug))";

type Row = {
  id: string; title: string; body: string | null; image_urls: string[]; upvote_count: number; published_at: string | null; created_at: string;
  vendors: { id: string; slug: string; name: string; avatar_url: string | null; locality: string | null; status: string; categories: { name: string; slug: string } | null };
};

function toPost(r: Row): FeedPost {
  return {
    id: r.id, title: r.title, body: r.body, images: r.image_urls ?? [], upvotes: r.upvote_count, publishedAt: r.published_at ?? r.created_at,
    vendor: {
      id: r.vendors.id, slug: r.vendors.slug, name: r.vendors.name, avatar: r.vendors.avatar_url, locality: r.vendors.locality,
      category: r.vendors.categories?.name ?? null, categorySlug: r.vendors.categories?.slug ?? null,
    },
  };
}

/** Approved posts from active vendors (row-level security also enforces this for the public). */
export async function getPostsFeed(sort: FeedSort, category?: string): Promise<FeedPost[]> {
  const supabase = await createClient();
  let q = supabase.from("vendor_updates").select(SELECT).eq("moderation", "approved").eq("vendors.status", "active").eq("vendors.is_demo", isDemoSite());
  if (category) {
    const { data: cat } = await supabase.from("categories").select("id").eq("slug", category).maybeSingle();
    if (!cat) return [];
    q = q.eq("vendors.primary_category_id", cat.id);
  }
  q = sort === "top"
    ? q.order("upvote_count", { ascending: false }).order("published_at", { ascending: false })
    : q.order("published_at", { ascending: false });
  const { data } = await q.limit(60);
  const rows = (data ?? []) as unknown as Row[];
  return rows.map(toPost);
}

export const getPost = cache(async (id: string): Promise<FeedPost | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("vendor_updates").select(SELECT).eq("id", id).eq("moderation", "approved").eq("vendors.status", "active").eq("vendors.is_demo", isDemoSite()).maybeSingle();
  return data ? toPost(data as unknown as Row) : null;
});

export async function getMoreFromVendor(vendorId: string, exclude: string): Promise<FeedPost[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("vendor_updates").select(SELECT).eq("vendor_id", vendorId).eq("moderation", "approved")
    .neq("id", exclude).order("published_at", { ascending: false }).limit(3);
  return ((data ?? []) as unknown as Row[]).map(toPost);
}

/** Which of these posts the signed-in viewer has upvoted. */
export async function getMyUpvotes(viewerId: string | undefined, postIds: string[]): Promise<Set<string>> {
  if (!viewerId || !postIds.length) return new Set();
  const supabase = await createClient();
  const { data } = await supabase.from("post_upvotes").select("post_id").eq("user_id", viewerId).in("post_id", postIds);
  return new Set((data ?? []).map((r) => r.post_id));
}

export async function getPostCategories(): Promise<{ slug: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("slug, name").order("name");
  return data ?? [];
}
