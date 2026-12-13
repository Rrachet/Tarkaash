import type { Metadata } from "next";
import Link from "next/link";
import { Flame, Clock, Megaphone, ShieldCheck, Sparkles } from "lucide-react";
import { getViewer } from "@/lib/auth";
import { getMyUpvotes, getPostCategories, getPostsFeed, type FeedSort } from "@/lib/data/posts";
import { PostCard } from "@/components/posts/post-card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/cn";

export const metadata: Metadata = pageMeta({
  title: "Posts from Local Providers in Hyderabad",
  description: "Fresh offers, new menus, seasonal slots and launches from home bakers, tutors, beauticians, decorators and other local providers on Tarkkash. Upvote the ones you love.",
  path: "/posts",
  keywords: ["local offers Hyderabad", "home business updates Hyderabad", "new local services Hyderabad"],
});

type SP = Promise<{ sort?: string; topic?: string }>;

export default async function PostsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const sort: FeedSort = sp.sort === "new" ? "new" : "top";
  const topic = sp.topic && /^[a-z0-9-]{1,60}$/.test(sp.topic) ? sp.topic : undefined;
  const [viewer, posts, topics] = await Promise.all([getViewer(), getPostsFeed(sort, topic), getPostCategories()]);
  const mine = await getMyUpvotes(viewer?.id, posts.map((p) => p.id));
  const isVendor = !!viewer?.vendorIds.length;
  const href = (s: FeedSort, t?: string) => `/posts?${new URLSearchParams({ ...(s === "new" ? { sort: "new" } : {}), ...(t ? { topic: t } : {}) })}`;

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <p className="eyebrow text-gold-600">Posts</p>
          <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">What&rsquo;s new from local providers</h1>
          <p className="mt-2 max-w-2xl text-slate">Offers, launches and seasonal slots from independent businesses across Hyderabad. Upvote what you like; enquire through Tarkkash in one tap.</p>

          <div className="mt-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Sort posts">
            {([["top", "Top", Flame], ["new", "Newest", Clock]] as const).map(([k, label, Icon]) => (
              <Link key={k} href={href(k, topic)} role="tab" aria-selected={sort === k}
                className={cn("inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition",
                  sort === k ? "border-teal bg-teal text-white" : "border-line bg-white hover:border-teal/40")}>
                <Icon className="size-4" />{label}
              </Link>
            ))}
          </div>
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
            <Link href={href(sort)} className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-semibold", !topic ? "bg-ink text-white" : "bg-cream-200 text-ink hover:bg-line")}>All topics</Link>
            {topics.map((t) => (
              <Link key={t.slug} href={href(sort, t.slug)}
                className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-semibold", topic === t.slug ? "bg-ink text-white" : "bg-cream-200 text-ink hover:bg-line")}>{t.name}</Link>
            ))}
          </div>

          {posts.length ? (
            <ol className="mt-6 space-y-3" data-stagger>
              {posts.map((p, i) => <PostCard key={p.id} post={p} rank={sort === "top" ? i + 1 : undefined} upvoted={mine.has(p.id)} signedIn={!!viewer} />)}
            </ol>
          ) : (
            <EmptyState className="mt-6" icon={<Megaphone className="size-6" />} title="No posts here yet">
              Try another topic, or check back soon.
            </EmptyState>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <div className="bg-teal-deep p-5 text-white">
              <Sparkles className="size-6 text-gold" />
              <h2 className="mt-3 text-xl font-semibold">Run a local business?</h2>
              <p className="mt-1 text-sm text-white/75">Share an offer or a launch with a photo and a caption. Our team checks every post within 30 minutes, then it goes live here for everyone.</p>
            </div>
            <div className="p-5">
              {isVendor
                ? <ButtonLink href="/vendor/posts" variant="gold" className="w-full">Write a post</ButtonLink>
                : <ButtonLink href="/list-your-service" variant="gold" className="w-full">List your service</ButtonLink>}
            </div>
          </div>
          <div className="card flex gap-3 p-5 text-sm">
            <ShieldCheck className="size-5 shrink-0 text-teal" />
            <p className="text-slate">Every post is reviewed by Tarkkash before it appears. Enquiries still go through us, so your number stays private.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
