import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getAdminOrders } from "@/lib/data/admin";
import { ORDER_STATUS } from "@/lib/status";
import { formatINR, timeAgo } from "@/lib/format";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { PageTitle } from "@/components/portal/topbar";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Orders" };
const FILTERS = ["submitted", "new", "accepted", "in_progress", "completed", "payment_recorded", "closed", "cancelled", "declined", "all"];

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; q?: string }> }) {
  await requireRole(["admin", "finance"], "/admin");
  const sp = await searchParams;
  const status = sp.status && FILTERS.includes(sp.status) ? sp.status : "submitted";
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.trim() || undefined;
  const { rows, total } = await getAdminOrders(status, page, q);
  const href = (patch: { status?: string; page?: number }) => {
    const p = new URLSearchParams({ status: patch.status ?? status });
    if (q) p.set("q", q);
    if (patch.page && patch.page > 1) p.set("page", String(patch.page));
    return `/admin/orders?${p.toString()}`;
  };
  return (
    <>
      <PageTitle title="Orders" actions={
        <form action="/admin/orders" role="search" className="relative">
          <input type="hidden" name="status" value={status} />
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Reference, customer or item" aria-label="Search orders" className="h-10 w-full rounded-full border border-line bg-white pl-9 pr-4 text-sm sm:w-64" />
        </form>
      }>Submitted orders wait for Tarkkash verification before closing. Closing books commission and fees.</PageTitle>
      <div className="mb-5 flex gap-2 overflow-x-auto scrollbar-none">
        {FILTERS.map((f) => <Link key={f} href={href({ status: f })} className={cn("inline-flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold", status === f ? "border-teal bg-teal text-white" : "border-line bg-white")}>{f === "all" ? "All" : ORDER_STATUS[f]?.label}</Link>)}
      </div>
      {!rows.length ? <EmptyState title={q ? "No matching orders" : "No orders here"}>{q ? <>Nothing matches “{q}” in this view. <Link href={`/admin/orders?status=${status}`} className="font-semibold text-teal hover:underline">Clear search</Link></> : null}</EmptyState> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-cream text-left text-xs uppercase tracking-wider text-slate"><tr><th className="px-5 py-3">Order</th><th className="px-5 py-3">Vendor</th><th className="px-5 py-3">Service</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Created</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((o) => (
                <tr key={o.id} className="hover:bg-cream/60">
                  <td className="px-5 py-3"><Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-teal hover:underline">{o.ref_code}</Link></td>
                  <td className="px-5 py-3">{o.vendors?.name}</td><td className="px-5 py-3">{o.title}</td><td className="px-5 py-3">{o.customer_display_name}</td>
                  <td className="px-5 py-3 font-semibold">{formatINR(o.agreed_amount)}</td><td className="px-5 py-3"><StatusBadge map={ORDER_STATUS} status={o.status} /></td><td className="px-5 py-3 text-slate">{timeAgo(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t border-line px-5 py-3 text-sm text-slate">
            <span>{total} orders</span>
            <div className="flex gap-2">
              {page > 1 && <Link href={href({ page: page - 1 })} className="rounded-full border border-line px-3 py-1.5 font-semibold text-ink">Previous</Link>}
              {page * 25 < total && <Link href={href({ page: page + 1 })} className="rounded-full border border-line px-3 py-1.5 font-semibold text-ink">Next</Link>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
