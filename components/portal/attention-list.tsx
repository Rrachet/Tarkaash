import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/cn";

export type AttentionItem = {
  key: string;
  count: number;
  title: string;
  detail?: string;
  href: string;
  tone?: "urgent" | "normal" | "info";
  icon: React.ReactNode;
};

/** A short, linked list of things that need someone's attention. Only items with a count above zero are shown. */
export function AttentionList({ title, items, allClear, tour }: { title: string; items: AttentionItem[]; allClear: string; tour?: string }) {
  const open = items.filter((i) => i.count > 0);
  return (
    <section aria-labelledby={`${tour ?? "attention"}-title`} data-tour={tour} className="card mb-6 overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 id={`${tour ?? "attention"}-title`} className="font-sans text-base font-semibold">{title}</h2>
        {open.length > 0 && <span className="rounded-full bg-gold-pale px-2.5 py-0.5 text-xs font-semibold text-[#7a5210]">{open.length} to do</span>}
      </div>
      {open.length === 0 ? (
        <p className="flex items-center gap-3 px-5 py-5 text-sm text-slate"><CheckCircle2 className="size-5 text-success" aria-hidden />{allClear}</p>
      ) : (
        <ul className="grid divide-y divide-line md:grid-cols-2 md:divide-y-0">
          {open.map((i) => (
            <li key={i.key} className="md:border-b md:border-line md:odd:border-r">
              <Link href={i.href} className="group flex items-center gap-4 px-5 py-4 transition hover:bg-cream/60">
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl",
                  i.tone === "urgent" ? "bg-danger-soft text-danger" : i.tone === "info" ? "bg-mint text-teal" : "bg-gold-pale text-[#7a5210]")}>{i.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold"><span className="tabular-nums">{i.count}</span> {i.title}</span>
                  {i.detail && <span className={cn("block truncate text-sm", i.tone === "urgent" ? "text-danger" : "text-slate")}>{i.detail}</span>}
                </span>
                <ArrowRight className="size-4 shrink-0 text-teal transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
