import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getVendorShell(vendorId: string) {
  const supabase = await createClient();
  const [{ data: vendor }, { count: unread }, { count: needsResponse }] = await Promise.all([
    supabase.from("vendors").select("id, slug, name, tagline, avatar_url, status, verification, is_demo").eq("id", vendorId).single(),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("audience", "vendor").eq("vendor_id", vendorId).is("read_at", null),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("vendor_id", vendorId).eq("status", "new"),
  ]);
  return { vendor, unread: unread ?? 0, needsResponse: needsResponse ?? 0 };
}

export const ORDER_FILTERS: Record<string, { label: string; statuses: string[] }> = {
  all: { label: "All", statuses: [] },
  new: { label: "Needs response", statuses: ["new"] },
  active: { label: "Active", statuses: ["accepted", "in_progress", "completed"] },
  payment: { label: "To submit", statuses: ["payment_recorded"] },
  submitted: { label: "With Tarkkash", statuses: ["submitted"] },
  closed: { label: "Closed", statuses: ["closed"] },
  lost: { label: "Declined / cancelled", statuses: ["declined", "cancelled"] },
};

/** Strip characters that would break a PostgREST or() filter. */
export function safeSearch(q?: string): string | undefined {
  const t = q?.replace(/[,()*%\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return t ? t : undefined;
}

export async function getVendorOrders(vendorId: string, filter: string, page = 1, pageSize = 20, search?: string) {
  const supabase = await createClient();
  const f = ORDER_FILTERS[filter] ?? ORDER_FILTERS.all!;
  const term = safeSearch(search);
  let q = supabase.from("orders")
    .select("id, ref_code, title, status, agreed_amount, scheduled_for, created_at, customer_display_name, is_demo, enquiries(ref_code, preferred_date)", { count: "exact" })
    .eq("vendor_id", vendorId).order("created_at", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1);
  if (f.statuses.length) q = q.in("status", f.statuses as never);
  if (term) q = q.or(`ref_code.ilike.%${term}%,customer_display_name.ilike.%${term}%,title.ilike.%${term}%`);
  // Exact counts per tab (head-only queries, so they stay correct beyond 1000 orders).
  const entries = Object.entries(ORDER_FILTERS);
  const [{ data, count }, ...countRes] = await Promise.all([
    q,
    ...entries.map(([, def]) => {
      let c = supabase.from("orders").select("id", { count: "exact", head: true }).eq("vendor_id", vendorId);
      if (def.statuses.length) c = c.in("status", def.statuses as never);
      return c;
    }),
  ]);
  const counts: Record<string, number> = {};
  entries.forEach(([k], i) => { counts[k] = countRes[i]?.count ?? 0; });
  return { orders: data ?? [], total: count ?? 0, counts };
}

export async function getVendorOrder(orderId: string) {
  const supabase = await createClient();
  const { data: order } = await supabase.from("orders")
    .select("*, services(title, price_type, price_amount, price_unit), vendors(name, slug), enquiries(ref_code, request, preferred_date, preferred_time, locality, details, assist_opt_in, assist_fee, source, created_at)")
    .eq("id", orderId).maybeSingle();
  if (!order) return null;
  const [{ data: history }, { data: payments }] = await Promise.all([
    supabase.from("order_status_history").select("id, from_status, to_status, actor_role, note, created_at").eq("order_id", orderId).order("created_at"),
    supabase.from("payments").select("id, amount, method, status, transaction_ref, created_at").eq("order_id", orderId).order("created_at"),
  ]);
  return { order, history: history ?? [], payments: payments ?? [] };
}

export type VendorAttention = {
  new_orders: number; new_overdue: number; oldest_new: string | null; upcoming: number; unpaid: number;
  rejected_payments: number; unread: number; pending_posts: number; pending_services: number;
};

/** Everything a vendor should act on now, from one database call. */
export async function getVendorAttention(vendorId: string): Promise<VendorAttention | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("vendor_attention", { p_vendor: vendorId });
  if (error || !data) return null;
  return data as unknown as VendorAttention;
}
