import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronUp, ExternalLink, Megaphone } from "lucide-react";
import { requireVendor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/portal/topbar";
import { StatCard } from "@/components/ui/misc";
import { StatusBadge } from "@/components/ui/badge";
import { PostComposer } from "@/components/posts/post-composer";
import { DeletePostButton } from "@/components/posts/delete-post-button";
import { ApprovalCountdown } from "@/components/vendor-portal/approval-countdown";
import { MODERATION_STATUS } from "@/lib/status";
import { sizedImage, timeAgo } from "@/lib/format";

export const metadata: Metadata = { title: "Posts" };

export default async function VendorPostsPage() {
  const { vendorId } = await requireVendor();
  const supabase = await createClient();
  const [{ data: vendor }, { data: posts }] = await Promise.all([
    supabase.from("vendors").select("id, name, avatar_url, locality, status, categories:primary_category_id(name)").eq("id", vendorId).single(),
    supabase.from("vendor_updates")
      .select("id, title, body, image_urls, moderation, moderation_note, approval_due_at, upvote_count, created_at, published_at")
      .eq("vendor_id", vendorId).order("created_at", { ascending: false }),
  ]);
  const list = posts ?? [];
  const live = list.filter((p) => p.moderation === "approved");
  const waiting = list.filter((p) => p.moderation === "pending").length;
  const upvotes = live.reduce((n, p) => n + p.upvote_count, 0);

  return (
    <>
      <PageTitle title="Posts">
        Share offers, launches and seasonal slots with photos. Every post is checked by the Tarkkash team within 30 minutes, then it goes live on the public Posts page and your followers are told.
      </PageTitle>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Live posts" value={live.length} icon={<Megaphone className="size-4" />} />
        <StatCard label="Waiting for approval" value={waiting} tone="gold" />
        <StatCard label="Upvotes received" value={upvotes} icon={<ChevronUp className="size-4" />} tone="mint" />
      </div>

      {vendor?.status !== "active" && (
        <p className="mb-6 rounded-xl bg-gold-pale px-4 py-3 text-sm font-medium text-[#7a5210]">
          You can write posts now. They appear publicly once your vendor registration is approved.
        </p>
      )}

      <PostComposer vendor={{
        id: vendorId, name: vendor?.name ?? "Your business", avatar: vendor?.avatar_url ?? null,
        category: vendor?.categories?.name ?? null, locality: vendor?.locality ?? null,
      }} />

      <section className="mt-8">
        <h2 className="font-sans text-base font-semibold">Your posts</h2>
        {list.length ? (
          <ul className="mt-3 grid gap-3 lg:grid-cols-2">
            {list.map((p) => (
              <li key={p.id} className="card flex gap-4 p-4">
                <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-cream-200">
                  {p.image_urls[0]
                    ? <Image src={sizedImage(p.image_urls[0], 200, 200)!} alt="" fill unoptimized className="object-cover" sizes="80px" />
                    : <span className="flex size-full items-center justify-center"><Megaphone className="size-6 text-slate/40" /></span>}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge map={MODERATION_STATUS} status={p.moderation} />
                    {p.moderation === "pending" && p.approval_due_at && <ApprovalCountdown dueAt={p.approval_due_at} className="text-xs text-slate" />}
                    {p.moderation === "approved" && <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-ink"><ChevronUp className="size-3.5" />{p.upvote_count}</span>}
                  </div>
                  <p className="mt-1 font-semibold leading-snug">{p.title}</p>
                  {p.body && <p className="line-clamp-2 text-sm text-slate">{p.body}</p>}
                  {p.moderation === "rejected" && p.moderation_note && <p className="mt-1 rounded-lg bg-danger-soft px-2.5 py-1.5 text-xs text-danger">Reason: {p.moderation_note}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate">
                    <span>{timeAgo(p.published_at ?? p.created_at)}</span>
                    {p.moderation === "approved" && vendor?.status === "active" && (
                      <Link href={`/posts/${p.id}`} className="inline-flex items-center gap-0.5 font-semibold text-teal hover:underline">View live <ExternalLink className="size-3" /></Link>
                    )}
                    <DeletePostButton id={p.id} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-slate">No posts yet. Your first one takes a minute.</p>}
      </section>
    </>
  );
}
