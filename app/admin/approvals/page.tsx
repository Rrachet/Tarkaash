import type { Metadata } from "next";
import Link from "next/link";
import { Globe, MapPin, MessageCircle, Phone } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageTitle } from "@/components/portal/topbar";
import { StatCard } from "@/components/ui/misc";
import { ApprovalActions } from "@/components/admin/approval-actions";
import { ApprovalCountdown } from "@/components/vendor-portal/approval-countdown";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Vendor approvals" };

const HELP_LABEL: Record<string, string> = {
  visibility: "Visibility", enquiries: "Enquiries", promotions: "Promotions", online_profile: "Online profile", other: "Other",
};

async function loadApprovals() {
  const supabase = await createClient();
  const now = Date.now();
  const since = new Date(now - 30 * 86_400_000).toISOString();
  const [{ data: pending }, { data: recent }] = await Promise.all([
    supabase.from("vendors")
      .select("id, name, owner_name, phone, address, locality, city, website, help_with, applicant_notes, submitted_at, approval_due_at, created_at, categories:primary_category_id(name), vendor_members(user_id)")
      .eq("status", "pending").order("approval_due_at", { ascending: true, nullsFirst: false }).order("created_at"),
    supabase.from("vendors").select("submitted_at, approved_at").not("approved_at", "is", null).not("submitted_at", "is", null).gte("approved_at", since),
  ]);
  const overdue = (pending ?? []).filter((v) => v.approval_due_at && new Date(v.approval_due_at).getTime() < now).length;
  const mins = (recent ?? []).map((r) => (new Date(r.approved_at!).getTime() - new Date(r.submitted_at!).getTime()) / 60_000).sort((a, b) => a - b);
  const median = mins.length ? Math.round(mins[Math.floor(mins.length / 2)]!) : null;
  const onTime = mins.length ? Math.round((mins.filter((m) => m <= 120).length / mins.length) * 100) : null;
  const userIds = (pending ?? []).flatMap((v) => v.vendor_members.map((m) => m.user_id));
  const { data: people } = userIds.length ? await supabase.from("profiles").select("id, email").in("id", userIds) : { data: [] };
  const emailOf = new Map((people ?? []).map((x) => [x.id, x.email]));
  const rows = (pending ?? []).map((v) => ({ ...v, email: v.vendor_members.map((m) => emailOf.get(m.user_id)).find(Boolean) ?? null }));
  return { pending: rows, overdue, median, onTime };
}

export default async function ApprovalsPage() {
  const viewer = await requireRole(["admin", "finance"], "/admin");
  const { pending, overdue, median, onTime } = await loadApprovals();
  const wa = (p: string) => `https://wa.me/${p.replace(/[^0-9]/g, "").replace(/^(\d{10})$/, "91$1")}`;

  return (
    <>
      <PageTitle title="Vendor approvals">Every new vendor fills the registration form after signing in. Verify who they are and approve within 2 hours.</PageTitle>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Waiting for approval" value={pending?.length ?? 0} tone="gold" />
        <StatCard label="Overdue (over 2 hours)" value={overdue} tone={overdue ? "rose" : "mint"} />
        <StatCard label="Median time to approve (30 days)" value={median === null ? "N/A" : `${median} min`} sub={onTime === null ? undefined : `${onTime}% within 2 hours`} tone="teal" />
      </div>

      {!pending?.length ? (
        <p className="card mt-6 p-10 text-center text-slate">No registrations waiting. New ones appear here instantly, and the team is alerted by email and WhatsApp.</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {pending.map((v) => {
            const email = v.email;
            return (
              <li key={v.id} className="card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold">{v.name}</h2>
                    <p className="text-sm text-slate">{v.categories?.name ?? "No category"} · submitted {formatDateTime(v.submitted_at ?? v.created_at)}</p>
                  </div>
                  {v.approval_due_at ? <ApprovalCountdown dueAt={v.approval_due_at} compact /> : <span className="rounded-full bg-cream px-2.5 py-1 text-xs font-semibold text-slate">Older application</span>}
                </div>
                <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs font-semibold uppercase text-slate">Owner</dt><dd>{v.owner_name ?? "N/A"}{email && <span className="block text-slate">{email}</span>}</dd></div>
                  <div>
                    <dt className="text-xs font-semibold uppercase text-slate">Phone / WhatsApp</dt>
                    <dd className="flex flex-wrap items-center gap-3">{v.phone ?? "N/A"}
                      {v.phone && <a href={`tel:${v.phone}`} className="inline-flex items-center gap-1 font-semibold text-teal hover:underline"><Phone className="size-3.5" />Call</a>}
                      {v.phone && <a href={wa(v.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-success hover:underline"><MessageCircle className="size-3.5" />WhatsApp</a>}
                    </dd>
                  </div>
                  <div><dt className="text-xs font-semibold uppercase text-slate">City / locality</dt><dd className="flex items-center gap-1"><MapPin className="size-3.5 text-slate" />{v.locality}, {v.city}</dd></div>
                  <div><dt className="text-xs font-semibold uppercase text-slate">Business address</dt><dd>{v.address ?? "N/A"}</dd></div>
                  <div><dt className="text-xs font-semibold uppercase text-slate">Wants help with</dt><dd>{v.help_with?.length ? v.help_with.map((h) => HELP_LABEL[h] ?? h).join(", ") : "N/A"}</dd></div>
                  <div><dt className="text-xs font-semibold uppercase text-slate">Website / social</dt><dd>{v.website ? <a href={v.website.startsWith("http") ? v.website : `https://${v.website}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-teal hover:underline"><Globe className="size-3.5" />{v.website}</a> : "N/A"}</dd></div>
                  {v.applicant_notes && <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase text-slate">Anything else</dt><dd className="whitespace-pre-line">{v.applicant_notes}</dd></div>}
                </dl>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <Link href={`/admin/vendors/${v.id}`} className="text-sm font-semibold text-teal hover:underline">Open full profile and verification checklist</Link>
                  <ApprovalActions vendorId={v.id} name={v.name} readOnly={viewer.readOnly || viewer.role !== "admin"} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
