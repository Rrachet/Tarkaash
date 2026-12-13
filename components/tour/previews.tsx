import { BadgeCheck, Bell, CheckCircle2, Clock, IndianRupee, MessageCircle, Phone, Timer, UserCheck } from "lucide-react";
import type { TourPreview } from "@/lib/content/tour";

/** Sample screens for the parts of Tarkkash that sit behind a login. Illustrative only. */
export function TourPreviewCard({ kind }: { kind: TourPreview }) {
  return (
    <div className="rounded-xl border border-line bg-cream/60 p-3 text-[13px] text-ink" aria-label="Sample screen">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate">Sample screen</p>
      {PREVIEWS[kind]}
    </div>
  );
}

const Row = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 shadow-sm ${className}`}>{children}</div>
);
const Pill = ({ children, tone = "teal" }: { children: React.ReactNode; tone?: "teal" | "gold" | "mint" | "rose" }) => {
  const t = { teal: "bg-teal/10 text-teal", gold: "bg-gold/20 text-teal-deep", mint: "bg-mint text-teal-deep", rose: "bg-danger/10 text-danger" }[tone];
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${t}`}>{children}</span>;
};
const Btn = ({ children, ghost }: { children: React.ReactNode; ghost?: boolean }) => (
  <span className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${ghost ? "border border-line text-slate" : "bg-teal-deep text-white"}`}>{children}</span>
);

const STAGES = ["Received", "Assigned", "Accepted", "In progress", "Completed"];
function Stages({ at }: { at: number }) {
  return (
    <ol className="mt-2 grid grid-cols-5 gap-1">
      {STAGES.map((s, i) => (
        <li key={s} className="text-center">
          <span className={`mx-auto block h-1.5 rounded-full ${i <= at ? "bg-teal" : "bg-line"}`} />
          <span className={`mt-1 block text-[10px] leading-tight ${i <= at ? "font-semibold text-teal-deep" : "text-slate"}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

const PREVIEWS: Record<TourPreview, React.ReactNode> = {
  "enquiry-sent": (
    <div className="space-y-2">
      <Row className="flex-col items-start">
        <span className="flex items-center gap-1.5 font-semibold text-success"><CheckCircle2 className="size-4" />Enquiry sent to Tarkkash</span>
        <span className="text-slate">Your reference: <strong className="font-mono text-ink">TK-1412-MB7Q2K</strong></span>
      </Row>
      <Row><span className="flex items-center gap-1.5"><Bell className="size-3.5 text-gold-600" />Email: &ldquo;We received your enquiry&rdquo;</span><Pill tone="mint">Sent</Pill></Row>
      <Row><span className="flex items-center gap-1.5"><MessageCircle className="size-3.5 text-success" />WhatsApp confirmation</span><Pill tone="mint">Sent</Pill></Row>
    </div>
  ),
  "customer-account": (
    <div className="space-y-2">
      <Row className="flex-col items-stretch">
        <span className="flex justify-between"><strong>Birthday cake, 1 kg</strong><Pill>TK-1412-MB7Q2K</Pill></span>
        <span className="text-slate">Meera&apos;s Home Baking · Sat, 5 pm · Kondapur</span>
        <Stages at={3} />
      </Row>
      <Row><span>Email &amp; WhatsApp updates</span><Pill tone="mint">On</Pill></Row>
    </div>
  ),
  "vendor-register": (
    <div className="space-y-1.5">
      {[["Business name", "Meera's Home Baking"], ["Owner", "Meera R."], ["Phone / WhatsApp", "98xxxxxx21"], ["Category · Area", "Home baking · Kondapur"]].map(([k, v]) => (
        <Row key={k}><span className="text-slate">{k}</span><span className="font-medium">{v}</span></Row>
      ))}
      <Row><span className="flex items-center gap-1.5 font-semibold text-teal-deep"><Timer className="size-3.5" />Registration under review</span><Pill tone="gold">1h 52m left</Pill></Row>
    </div>
  ),
  "vendor-dashboard": (
    <div className="grid grid-cols-2 gap-2">
      {[["New enquiries", "3"], ["Active orders", "5"], ["Earned this month", "₹18,400"], ["Profile views", "412"]].map(([k, v]) => (
        <div key={k} className="rounded-lg bg-white p-2.5 shadow-sm"><p className="text-[11px] text-slate">{k}</p><p className="font-display text-lg font-semibold text-teal-deep">{v}</p></div>
      ))}
    </div>
  ),
  "vendor-order": (
    <div className="space-y-2">
      <Row className="flex-col items-stretch">
        <span className="flex justify-between"><strong>New enquiry assigned</strong><Pill tone="gold">New</Pill></span>
        <span className="text-slate">Birthday cake, 1 kg, chocolate · Sat 5 pm · Kondapur</span>
        <span className="mt-1 flex items-center gap-2"><IndianRupee className="size-3.5 text-slate" /><span className="rounded border border-line px-2 py-0.5">1,200</span><span className="text-slate">agreed price</span></span>
        <span className="mt-2 flex gap-2"><Btn><CheckCircle2 className="size-3" />Accept</Btn><Btn ghost>Decline</Btn></span>
      </Row>
    </div>
  ),
  "vendor-progress": (
    <div className="space-y-2">
      <Row className="flex-col items-stretch"><strong>Birthday cake, 1 kg</strong><Stages at={4} /></Row>
      <Row><span>Payment recorded · UPI</span><span className="font-semibold">₹1,200</span></Row>
      <div className="flex justify-end"><Btn>Submit to Tarkkash</Btn></div>
    </div>
  ),
  "team-approvals": (
    <div className="space-y-2">
      <Row className="flex-col items-stretch">
        <span className="flex justify-between"><strong>Meera&apos;s Home Baking</strong><Pill tone="gold"><Clock className="mr-0.5 inline size-3" />1h 40m</Pill></span>
        <span className="text-slate">Meera R. · Home baking · Kondapur</span>
        <span className="mt-2 flex flex-wrap gap-2"><Btn ghost><Phone className="size-3" />Call</Btn><Btn ghost><MessageCircle className="size-3" />WhatsApp</Btn><Btn><UserCheck className="size-3" />Approve</Btn></span>
      </Row>
    </div>
  ),
  "team-queue": (
    <div className="space-y-1.5">
      {[["TK-1412-MB7Q2K", "Birthday cake · Kondapur", "New"], ["TK-1412-QX81LA", "Maths tutor · Gachibowli", "Assigned"], ["TK-1312-PA33ZT", "Daily tiffin · Madhapur", "Accepted"]].map(([ref, what, st]) => (
        <Row key={ref}><span><strong className="font-mono text-[12px]">{ref}</strong><span className="block text-slate">{what}</span></span>{st === "New" ? <Btn>Assign</Btn> : <Pill>{st}</Pill>}</Row>
      ))}
    </div>
  ),
  "team-close": (
    <div className="space-y-2">
      <Row><span><strong>Order TK-1412-MB7Q2K</strong><span className="block text-slate">Submitted by Meera · ₹1,200 via UPI</span></span><Btn><BadgeCheck className="size-3" />Close</Btn></Row>
      <Row><span className="flex items-center gap-1.5"><Bell className="size-3.5 text-gold-600" />Delivery log: 7 emails, 7 WhatsApps</span><Pill tone="mint">All delivered</Pill></Row>
    </div>
  ),
};
