import Image from "next/image";
import Link from "next/link";
import { Images, MapPin } from "lucide-react";
import type { FeedPost } from "@/lib/data/posts";
import { UpvoteButton } from "@/components/posts/upvote-button";
import { Avatar } from "@/components/ui/misc";
import { sizedImage, timeAgo } from "@/lib/format";

/** One row of the feed: rank, thumbnail, headline, caption, vendor, upvote. The whole card links to the post. */
export function PostCard({ post, rank, upvoted, signedIn }: { post: FeedPost; rank?: number; upvoted: boolean; signedIn: boolean }) {
  const cover = post.images[0];
  return (
    <li className="group card relative flex items-start gap-3 p-3 transition duration-200 hover:border-gold/50 hover:shadow-[var(--shadow-lift)] sm:gap-4 sm:p-4">
      {rank !== undefined && <span className="hidden w-6 shrink-0 pt-5 text-center font-display text-lg font-semibold text-slate/70 sm:block">{rank}</span>}
      <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-cream-200 sm:size-24">
        {cover ? (
          <Image src={sizedImage(cover, 240, 240)!} alt="" fill unoptimized className="object-cover transition duration-500 group-hover:scale-105" sizes="96px" />
        ) : (
          <Avatar src={post.vendor.avatar} name={post.vendor.name} size={96} rounded="xl" className="size-full" />
        )}
        {post.images.length > 1 && (
          <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            <Images className="size-3" />{post.images.length}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-sans text-base font-semibold leading-snug sm:text-lg">
          <Link href={`/posts/${post.id}`} className="after:absolute after:inset-0 after:content-[''] hover:text-teal">{post.title}</Link>
        </h3>
        {post.body && <p className="mt-1 line-clamp-2 text-sm text-slate">{post.body}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate">
          <span className="font-semibold text-ink">{post.vendor.name}</span>
          {post.vendor.category && <span className="rounded-full bg-cream-200 px-2 py-0.5 font-medium text-ink/80">{post.vendor.category}</span>}
          {post.vendor.locality && <span className="inline-flex items-center gap-0.5"><MapPin className="size-3" />{post.vendor.locality}</span>}
          <span>· {timeAgo(post.publishedAt)}</span>
        </p>
      </div>
      <UpvoteButton postId={post.id} count={post.upvotes} upvoted={upvoted} signedIn={signedIn} next={`/posts/${post.id}`} />
    </li>
  );
}
