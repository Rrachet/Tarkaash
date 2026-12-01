"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/** "Approval expected in 1 h 24 min" style countdown to a due time; switches to "any minute now" once due. */
export function ApprovalCountdown({ dueAt, className, compact = false }: { dueAt: string; className?: string; compact?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 30_000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, []);
  if (now === null) return <span className={className}>&nbsp;</span>;
  const ms = new Date(dueAt).getTime() - now;
  const mins = Math.round(Math.abs(ms) / 60_000);
  const text = `${Math.floor(mins / 60) ? `${Math.floor(mins / 60)} h ` : ""}${mins % 60} min`;
  if (compact) {
    const tone = ms < 0 ? "bg-danger/10 text-danger" : ms < 60 * 60_000 ? "bg-gold-pale text-[#7a5210]" : "bg-mint text-teal";
    return <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", tone, className)}>{ms < 0 ? `Overdue by ${text}` : `Due in ${text}`}</span>;
  }
  return <span className={className}>{ms > 0 ? `Expected within ${text}` : "Any minute now"}</span>;
}
