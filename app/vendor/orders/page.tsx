import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, ChevronRight, Search, AlarmClock } from "lucide-react";
import { requireVendor } from "@/lib/auth";
import { getVendorOrders, ORDER_FILTERS } from "@/lib/data/vendor";
import { ORDER_STATUS } from "@/lib/status";
import { formatDate, formatINR, timeAgo } from "@/lib/format";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { PageTitle } from "@/components/portal/topbar";
import { cn } from "@/lib/cn";
import { olderThan } from "@/lib/dates";

export const metadata: Metadata = { title: "Orders & bookings" };

export default async function VendorOrdersPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string; q?: string }> }) {
  const { vendorId } = await requireVendor();
  const sp = await searchParams;
  const filter = sp.filter && sp.filter in ORDER_FILTERS ? sp.filter : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.trim() || undefined;
  const { orders, total, counts } = await getVendorOrders(vendorId, filter, page, 20, q);
  const qs = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    Object.entries({ filter, q, ...patch }).forEach(([k, v]) => v !== undefined && v !== "" && p.set(k, String(v)));
    return `/vendor/orders?${p.toString()}`;
  };
  const pages = Math.max(1, Math.ceil(total / 20));

  return (
    <>
      <PageTitle title="Orders & bookings" actions={
        <form action="/vendor/orders" role="search" className="relative">
          <input type="hidden" name="filter" value={filter} />
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Reference, customer or item" aria-label="Search orders"
            className="h-10 w-full rounded-full border border-line bg-white pl-9 pr-4 text-sm sm:w-64" />
        </form>
      }>Every order from acceptance to completion, managed through Tarkkash. New orders should get a reply within 2 hours.</PageTitle>
      <div className="mb-5 flex gap-2 overflow-x-auto scrollbar-none">
        {Object.entries(ORDER_FILTERS).map(([k, f]) => (
          <Link key={k} href={qs({ filter: k })} aria-current={filter === k ? "page" : undefined}
            className={cn("inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold",
              filter === k ? "border-teal bg-teal text-white" : "border-line bg-white hover:border-teal/40")}>
            {f.label}<span className={cn("rounded-full px-1.5 text-xs", filter === k ? "bg-white/20" : "bg-cream-200")}>{counts[k] ?? 0}</span>
          </Link>
        ))}
      </div>
      {orders.length === 0 ? (
        <EmptyState icon={<ClipboardList className="size-6" />} title={q ? "No matching orders" : "No orders here"}
          action={q ? <Link href={qs({ q: undefined })} className="text-sm font-semibold text-teal hover:underline">Clear search</Link> : undefined}>
          {q ? <>Nothing matches “{q}” in this view.</> : "Orders assigned to you by Tarkkash will appear in this list."}
        </EmptyState>
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/vendor/orders/${o.id}`} className="grid grid-cols-[1fr_auto] items-center gap-3 px-5 py-4 transition hover:bg-cream/60 md:grid-cols-[140px_1fr_140px_120px_170px_24px]">
                  <span className="font-mono text-sm font-semibold text-teal">{o.ref_code}</span>
                  <span className="min-w-0 md:order-none"><span className="block truncate font-medium">{o.title}</span><span className="block text-xs text-slate">{o.customer_display_name} · {timeAgo(o.created_at)}</span>
                    {o.status === "new" && olderThan(o.created_at, 2) && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger"><AlarmClock className="size-3.5" aria-hidden />Reply overdue</span>
                    )}
                  </span>
                  <span className="hidden text-sm text-slate md:block">{o.scheduled_for ? formatDate(o.scheduled_for) : "Date TBC"}</span>
                  <span className="hidden text-sm font-semibold md:block">{formatINR(o.agreed_amount)}</span>
                  <span className="col-span-2 md:col-span-1"><StatusBadge map={ORDER_STATUS} status={o.status} /></span>
                  <ChevronRight className="hidden size-5 text-slate md:block" />
                </Link>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm">
              <span className="text-slate">Page {page} of {pages} · {total} orders</span>
              <div className="flex gap-2">
                {page > 1 && <Link href={qs({ page: page - 1 })} className="rounded-full border border-line px-3 py-1.5 font-semibold hover:border-teal/40">Previous</Link>}
                {page < pages && <Link href={qs({ page: page + 1 })} className="rounded-full border border-line px-3 py-1.5 font-semibold hover:border-teal/40">Next</Link>}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
