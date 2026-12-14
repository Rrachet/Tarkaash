import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Clock, ShieldCheck, PhoneCall, Store, XCircle } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { PageTour } from "@/components/tour/tour";
import { createClient } from "@/lib/supabase/server";
import { getCategories } from "@/lib/data/public";
import { PRIVATE_ROBOTS } from "@/lib/seo";
import { VendorRegistrationForm } from "@/components/forms/vendor-registration-form";
import { ApprovalCountdown } from "@/components/vendor-portal/approval-countdown";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Vendor registration", robots: PRIVATE_ROBOTS };

const STEPS = [
  { icon: Store, title: "Tell us about your business", body: "A short form: who you are, what you do and where." },
  { icon: ShieldCheck, title: "We verify you", body: "The Tarkkash team checks your details and may call or WhatsApp you." },
  { icon: CheckCircle2, title: "Approved within 2 hours", body: "You can then add your services, prices and photos." },
];

export default async function VendorRegisterPage() {
  const viewer = await requireViewer("/vendor/register");
  if (viewer.role === "admin" || viewer.role === "finance") redirect("/admin");
  const supabase = await createClient();

  const vendorId = viewer.vendorIds[0];
  const { data: vendor } = vendorId
    ? await supabase.from("vendors").select("name, status, submitted_at, approval_due_at, locality, city").eq("id", vendorId).maybeSingle()
    : { data: null };
  if (vendor?.status === "active" && viewer.role === "vendor") redirect("/vendor");

  const [categories, { data: profile }, { data: ticket }] = await Promise.all([
    vendor ? Promise.resolve([]) : getCategories(),
    supabase.from("profiles").select("full_name, phone").eq("id", viewer.id).maybeSingle(),
    vendorId ? supabase.from("support_tickets").select("ref_code").eq("linked_id", vendorId).order("created_at", { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  return (
    <div className="bg-cream">
      <section className="bg-teal-deep text-white">
        <div className="container-page py-10 sm:py-14">
          <p className="eyebrow">Vendor registration</p>
          <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">{vendor ? "Your registration" : "Your business deserves to be discovered"}</h1>
          <p className="mt-2 max-w-2xl text-white/80">
            {vendor ? "Thanks for registering. Here is where things stand." : "Fill in this short form once. The Tarkkash team verifies every vendor and approves registrations within 2 hours."}
          </p>
          <ol data-tour="register-steps" className="mt-8 grid gap-4 sm:grid-cols-3">
            {STEPS.map(({ icon: I, title, body }, i) => (
              <li key={title} className="flex gap-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold text-teal-deep"><I className="size-5" /></span>
                <span><span className="block text-sm font-semibold">{i + 1}. {title}</span><span className="block text-xs text-white/70">{body}</span></span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-page py-10 sm:py-14">
        <div className="mx-auto max-w-3xl">
          {!vendor ? (
            <div data-tour="register-form" className="card p-6 sm:p-8">
              <h2 className="text-2xl font-semibold">Quick vendor registration</h2>
              <p className="mt-1 text-sm text-slate">Fields marked * are required. Takes about 2 minutes.</p>
              <div className="mt-6">
                <VendorRegistrationForm categories={categories.map((c) => ({ id: c.id, name: c.name }))}
                  defaults={{ fullName: profile?.full_name ?? viewer.name, email: viewer.email, phone: profile?.phone }} />
              </div>
            </div>
          ) : vendor.status === "rejected" ? (
            <div className="card p-8 text-center">
              <XCircle className="mx-auto size-12 text-danger" />
              <h2 className="mt-4 text-2xl font-semibold">Registration not approved</h2>
              <p className="mt-2 text-slate">We couldn&apos;t approve <strong>{vendor.name}</strong> yet. The reason was sent to you by email and WhatsApp. Contact us and we&apos;ll help you fix it.</p>
              <ButtonLink href="/contact?topic=listing" className="mt-6">Contact the Tarkkash team</ButtonLink>
            </div>
          ) : (
            <div className="card p-8 text-center" role="status">
              <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-gold-pale"><Clock className="size-8 text-gold-600" /></span>
              <h2 className="mt-4 text-2xl font-semibold">Registration under review</h2>
              <p className="mt-2 text-slate">
                <strong className="text-ink">{vendor.name}</strong> · {vendor.locality}, {vendor.city}
                {ticket?.ref_code && <> · Ref <span className="font-mono">{ticket.ref_code}</span></>}
              </p>
              {vendor.approval_due_at && (
                <p className="mx-auto mt-5 inline-flex rounded-full bg-mint px-5 py-2 text-sm font-semibold text-teal">
                  Approval: <ApprovalCountdown dueAt={vendor.approval_due_at} className="ml-1" />
                </p>
              )}
              <ul className="mx-auto mt-6 max-w-md space-y-2 text-left text-sm text-slate">
                <li>• We&apos;re verifying your details. We may call or WhatsApp you on the number you gave.</li>
                <li>• You&apos;ll get an email and WhatsApp the moment you&apos;re approved.</li>
                <li>• Then sign in again to open your vendor portal and add your services.</li>
              </ul>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <ButtonLink href="/contact?topic=listing" variant="outline"><PhoneCall className="size-4" /> Need help?</ButtonLink>
                <ButtonLink href="/">Back to Tarkkash</ButtonLink>
              </div>
            </div>
          )}
          <PageTour tourKey="vendor-register" autoStart={!vendor && !viewer.toursSeen.includes("vendor-register")} />
          <p className="mt-6 text-center text-xs text-slate">Signed in as {viewer.email}. Not a vendor? <Link href="/account" className="font-semibold text-teal hover:underline">Go to my account</Link></p>
        </div>
      </section>
    </div>
  );
}
