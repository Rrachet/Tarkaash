import type { Metadata } from "next";
import { Users, Heart, BellRing } from "lucide-react";
import { requireVendor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/portal/topbar";
import { StatCard } from "@/components/ui/misc";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { timeAgo } from "@/lib/format";
import { StatusBadge } from "@/components/ui/badge";
import { MODERATION_STATUS } from "@/lib/status";

export const metadata: Metadata = { title: "Followers" };

export default async function FollowersPage() {
  const { vendorId } = await requireVendor();
  const supabase = await createClient();
  const [followers, subscribers, likes, { data: updates }] = await Promise.all([
    supabase.from("follows").select("user_id", { count: "exact", head: true }).eq("vendor_id", vendorId),
    supabase.from("follows").select("user_id", { count: "exact", head: true }).eq("vendor_id", vendorId).eq("notify_updates", true),
    supabase.from("likes").select("user_id", { count: "exact", head: true }).eq("vendor_id", vendorId),
    supabase.from("vendor_updates").select("id, title, body, created_at, moderation, moderation_note").eq("vendor_id", vendorId).order("created_at", { ascending: false }),
  ]);
  return (
    <>
      <PageTitle title="Followers">People who follow you hear about every post you publish. Write posts with photos on the Posts page.</PageTitle>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Followers" value={followers.count ?? 0} icon={<Users className="size-4" />} />
        <StatCard label="Update subscribers" value={subscribers.count ?? 0} icon={<BellRing className="size-4" />} tone="gold" />
        <StatCard label="Saved by customers" value={likes.count ?? 0} icon={<Heart className="size-4" />} tone="rose" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="card flex flex-col items-start gap-3 p-5">
          <span className="flex size-11 items-center justify-center rounded-xl bg-gold-pale text-[#7a5210]"><Megaphone className="size-5" /></span>
          <h2 className="font-sans text-base font-semibold">Tell your followers what&rsquo;s new</h2>
          <p className="text-sm text-slate">Add photos, a headline and a caption. Tarkkash approves posts within 30 minutes, then they go live for everyone and your followers are notified.</p>
          <ButtonLink href="/vendor/posts" variant="gold">Write a post</ButtonLink>
        </div>
        <section data-reveal className="card p-5">
          <h2 className="font-sans text-base font-semibold">Your posts <Link href="/vendor/posts" className="ml-2 text-xs font-semibold text-teal hover:underline">Manage</Link></h2>
          {updates?.length ? (
            <ul className="mt-3 divide-y divide-line">
              {updates.map((u) => (
                <li key={u.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{u.title}</p>{u.moderation !== "approved" && <StatusBadge map={MODERATION_STATUS} status={u.moderation} />}</div>
                  {u.body && <p className="text-sm text-slate">{u.body}</p>}
                  {u.moderation === "rejected" && u.moderation_note && <p className="mt-1 text-xs text-danger">Reason: {u.moderation_note}</p>}
                  <p className="mt-1 text-xs text-slate">{timeAgo(u.created_at)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-slate">No updates yet.</p>}
        </section>
      </div>
    </>
  );
}
