"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronUp } from "lucide-react";
import { togglePostUpvote } from "@/lib/actions/posts";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

/** Product-Hunt style upvote box. Signed-out visitors are sent to sign in and brought back. */
export function UpvoteButton({ postId, count, upvoted, signedIn, next, size = "md", className }: {
  postId: string; count: number; upvoted: boolean; signedIn: boolean; next: string; size?: "md" | "lg"; className?: string;
}) {
  const [state, setState] = useState({ on: upvoted, n: count });
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();

  function click(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!signedIn) { router.push(`/login?next=${encodeURIComponent(next)}`); return; }
    const prev = state;
    setState({ on: !prev.on, n: Math.max(0, prev.n + (prev.on ? -1 : 1)) });
    start(async () => {
      const r = await togglePostUpvote(postId);
      if (r.ok) setState({ on: r.data.upvoted, n: r.data.count });
      else { setState(prev); toast("error", r.error); }
    });
  }

  return (
    <button type="button" onClick={click} disabled={pending} aria-pressed={state.on}
      aria-label={`${state.on ? "Remove upvote" : "Upvote"} (${state.n} upvotes)`}
      className={cn(
        "relative z-10 flex shrink-0 flex-col items-center justify-center rounded-xl border-2 font-semibold leading-none transition active:scale-95",
        size === "lg" ? "h-20 w-20 text-lg" : "h-16 w-14 text-sm",
        state.on ? "border-gold bg-gold text-teal-deep shadow-[0_8px_20px_-10px_rgb(217_164_65/0.9)]" : "border-line bg-white text-ink hover:border-gold hover:text-[#7a5210]",
        className,
      )}>
      <ChevronUp className={cn(size === "lg" ? "size-6" : "size-5", "transition-transform", state.on && "-translate-y-0.5")} strokeWidth={2.75} />
      <span className="mt-0.5 tabular-nums">{state.n}</span>
    </button>
  );
}
