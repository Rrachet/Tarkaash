import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, MessageSquareText, Store } from "lucide-react";
import { getViewer } from "@/lib/auth";
import { getMoreFromVendor, getMyUpvotes, getPost } from "@/lib/data/posts";
import { UpvoteButton } from "@/components/posts/upvote-button";
import { PostCard } from "@/components/posts/post-card";
import { ButtonLink } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { formatDateTime, sizedImage } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const p = await getPost(id);
  if (!p) return { title: "Post not found" };
  return pageMeta({
    title: `${p.title} · ${p.vendor.name}`,
    description: (p.body ?? `${p.title}. A post from ${p.vendor.name} on Tarkkash.`).slice(0, 300),
    path: `/posts/${p.id}`,
    image: p.images[0] ? sizedImage(p.images[0], 1200, 630)! : undefined,
  });
}

export default async function PostPage({ params }: { params: Params }) {
  const { id } = await params;
  const post = await getPost(id);
  if (!post) notFound();
  const [viewer, more] = await Promise.all([getViewer(), getMoreFromVendor(post.vendor.id, post.id)]);
  const mine = await getMyUpvotes(viewer?.id, [post.id, ...more.map((m) => m.id)]);
  const [first, ...rest] = post.images;

  return (
    <div className="container-page py-8 sm:py-12">
      <Link href="/posts" className="inline-flex items-center gap-1 text-sm font-semibold text-teal hover:underline"><ArrowLeft className="size-4" />All posts</Link>

      <article className="mt-5 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <div className="flex items-start gap-4">
            <Avatar src={post.vendor.avatar} name={post.vendor.name} size={56} rounded="xl" className="shrink-0" />
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-semibold leading-tight sm:text-4xl">{post.title}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate">
                <Link href={`/vendors/${post.vendor.slug}`} className="font-semibold text-ink hover:text-teal">{post.vendor.name}</Link>
                {post.vendor.category && <span className="rounded-full bg-cream-200 px-2 py-0.5 text-xs font-medium text-ink/80">{post.vendor.category}</span>}
                {post.vendor.locality && <span className="inline-flex items-center gap-0.5"><MapPin className="size-3.5" />{post.vendor.locality}</span>}
                <span>· {formatDateTime(post.publishedAt)}</span>
              </p>
            </div>
            <UpvoteButton postId={post.id} count={post.upvotes} upvoted={mine.has(post.id)} signedIn={!!viewer} next={`/posts/${post.id}`} size="lg" className="hidden sm:flex" />
          </div>

          {first && (
            <div className="mt-6 space-y-3">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-cream-200">
                <Image src={sizedImage(first, 1400, 1050)!} alt={post.title} fill unoptimized priority className="object-cover" sizes="(min-width: 1024px) 760px, 100vw" />
              </div>
              {rest.length > 0 && (
                <div className="grid grid-cols-3 gap-3">
                  {rest.map((src, i) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer" className="relative aspect-[4/3] overflow-hidden rounded-xl bg-cream-200">
                      <Image src={sizedImage(src, 500, 375)!} alt={`${post.title}, photo ${i + 2}`} fill unoptimized className="object-cover transition hover:scale-105" sizes="240px" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {post.body && <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-ink/90">{post.body}</p>}

          <div className="mt-6 flex items-center gap-3 sm:hidden">
            <UpvoteButton postId={post.id} count={post.upvotes} upvoted={mine.has(post.id)} signedIn={!!viewer} next={`/posts/${post.id}`} />
            <p className="text-sm text-slate">Like this? Give it an upvote.</p>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <Avatar src={post.vendor.avatar} name={post.vendor.name} size={48} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{post.vendor.name}</p>
                <p className="text-xs text-slate">{[post.vendor.category, post.vendor.locality].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-2">
              <ButtonLink href={`/vendors/${post.vendor.slug}#enquire`} variant="gold"><MessageSquareText className="size-4" />Send an enquiry</ButtonLink>
              <ButtonLink href={`/vendors/${post.vendor.slug}`} variant="outline"><Store className="size-4" />View profile</ButtonLink>
            </div>
            <p className="mt-3 text-xs text-slate">Enquiries go through Tarkkash. Your number is shared only with the provider who accepts.</p>
          </div>
        </aside>
      </article>

      {more.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold">More from {post.vendor.name}</h2>
          <ol className="mt-4 space-y-3">
            {more.map((m) => <PostCard key={m.id} post={m} upvoted={mine.has(m.id)} signedIn={!!viewer} />)}
          </ol>
        </section>
      )}
    </div>
  );
}
