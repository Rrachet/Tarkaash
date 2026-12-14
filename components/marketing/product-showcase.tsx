"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, BadgeCheck, Bell, CheckCircle2, Clock, Eye, Inbox, IndianRupee, LayoutDashboard, MessageCircle,
  Newspaper, Phone, ShoppingBag, Store, Timer, UserCheck, Wallet,
} from "lucide-react";
import { cn } from "@/lib/cn";

type TabId = "customer" | "vendor" | "team";
const TABS: { id: TabId; label: string; title: string; points: string[]; cta: { href: string; label: string } }[] = [
  {
    id: "customer", label: "For customers", title: "Send one enquiry, follow every step",
    points: [
      "A reference number the moment you send an enquiry",
      "See when it's assigned, accepted, in progress and done",
      "Updates by email and WhatsApp, so you never have to chase",
    ],
    cta: { href: "/signup?as=customer", label: "Create a free account" },
  },
  {
    id: "vendor", label: "For businesses", title: "Real enquiries, without the chasing",
    points: [
      "Orders arrive with the details already confirmed",
      "Accept, set your price, record payment, all in one place",
      "Posts and followers keep regular customers coming back",
    ],
    cta: { href: "/signup?as=vendor", label: "List your business" },
  },
  {
    id: "team", label: "The Tarkkash team", title: "People behind every enquiry",
    points: [
      "Every new business is checked and approved within 2 hours",
      "Every enquiry is confirmed and matched to the right provider",
      "Posts are reviewed within 30 minutes before they go live",
    ],
    cta: { href: "/about", label: "About Tarkkash" },
  },
];

/** "See Tarkkash in action": a tabbed look at each side of the product, drawn with sample data. */
export function ProductShowcase() {
  const [tab, setTab] = useState<TabId>("customer");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const active = TABS.find((t) => t.id === tab)!;

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const n = (i + dir + TABS.length) % TABS.length;
    setTab(TABS[n]!.id);
    refs.current[n]?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Product views" className="mx-auto flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-full bg-white p-1 shadow-sm ring-1 ring-line">
        {TABS.map((t, i) => (
          <button key={t.id} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`show-tab-${t.id}`}
            aria-selected={tab === t.id} aria-controls={`show-panel-${t.id}`} tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)} onKeyDown={(e) => onKey(e, i)}
            className={cn("h-10 rounded-full px-4 text-sm font-semibold transition sm:px-5",
              tab === t.id ? "bg-teal-deep text-white shadow" : "text-slate hover:text-teal-deep")}>
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`show-panel-${active.id}`} aria-labelledby={`show-tab-${active.id}`}
        className="mt-10 grid items-center gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div key={`copy-${active.id}`} className="animate-fade-in">
          <h3 className="text-3xl font-semibold leading-tight sm:text-4xl">{active.title}</h3>
          <ul className="mt-6 space-y-4">
            {active.points.map((p) => (
              <li key={p} className="flex gap-3 text-[15px] text-ink/85">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden />{p}
              </li>
            ))}
          </ul>
          <Link href={active.cta.href}
            className="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-teal-deep px-6 text-sm font-semibold text-white transition hover:bg-teal">
            {active.cta.label}<ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div key={`mock-${active.id}`} className="animate-fade-in">
          <Window title={active.id === "customer" ? "tarkkash.com/account" : active.id === "vendor" ? "tarkkash.com/vendor" : "tarkkash.com/admin"}>
            {active.id === "customer" ? <CustomerMock /> : active.id === "vendor" ? <VendorMock /> : <TeamMock />}
          </Window>
          <p className="mt-3 text-center text-xs text-slate">Illustration with sample data</p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ mock screens ------------------------------ */

function Window({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-lift)] ring-1 ring-line" aria-hidden>
      <div className="flex items-center gap-2 border-b border-line bg-cream-200/70 px-4 py-2.5">
        <span className="flex gap-1.5"><i className="size-2.5 rounded-full bg-[#f2b8b5]" /><i className="size-2.5 rounded-full bg-[#f4d58d]" /><i className="size-2.5 rounded-full bg-[#b9dcc4]" /></span>
        <span className="mx-auto truncate rounded-md bg-white px-3 py-0.5 text-[11px] text-slate">{title}</span>
      </div>
      <div className="text-[13px] text-ink">{children}</div>
    </div>
  );
}

const Pill = ({ children, tone = "teal" }: { children: React.ReactNode; tone?: "teal" | "gold" | "mint" }) => {
  const t = { teal: "bg-teal/10 text-teal", gold: "bg-gold/20 text-teal-deep", mint: "bg-mint text-teal-deep" }[tone];
  return <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${t}`}>{children}</span>;
};
const Btn = ({ children, ghost }: { children: React.ReactNode; ghost?: boolean }) => (
  <span className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-semibold ${ghost ? "border border-line text-slate" : "bg-teal-deep text-white"}`}>{children}</span>
);

const STAGES = ["Received", "Assigned", "Accepted", "In progress", "Completed"];
function Stages({ at }: { at: number }) {
  return (
    <ol className="mt-3 grid grid-cols-5 gap-1.5">
      {STAGES.map((s, i) => (
        <li key={s} className="min-w-0 text-center">
          <span className={`block h-1.5 rounded-full ${i <= at ? "bg-teal" : "bg-cream-200"}`} />
          <span className={`mt-1 block truncate text-[10px] ${i <= at ? "font-semibold text-teal-deep" : "text-slate"}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function CustomerMock() {
  return (
    <div className="relative bg-cream/60 p-4 sm:p-6">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-600">My account</p>
      <p className="font-display text-xl font-semibold">Namaste, Priya</p>
      <div className="mt-4 space-y-3">
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0"><p className="font-semibold">Birthday cake, 1 kg <span className="font-normal text-slate">· Meera&apos;s Home Baking</span></p>
              <p className="font-mono text-[11px] text-teal">TK-1412-MB7Q2K · Sat 5 pm · Kondapur</p></div>
            <Pill>In progress</Pill>
          </div>
          <Stages at={3} />
          <p className="mt-3 flex justify-between border-t border-line pt-2 text-slate">Agreed price <strong className="text-ink">₹1,200</strong></p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0"><p className="font-semibold">Maths tuition, class 8</p><p className="font-mono text-[11px] text-teal">TK-1412-QX81LA · Gachibowli</p></div>
            <Pill tone="gold">Assigned</Pill>
          </div>
          <Stages at={1} />
        </div>
      </div>
      <div className="absolute -bottom-1 right-3 hidden w-60 translate-y-1/3 rounded-xl bg-white p-3 shadow-[var(--shadow-lift)] ring-1 ring-line sm:block">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-success"><MessageCircle className="size-3.5" />WhatsApp · now</p>
        <p className="mt-1 leading-snug">Meera&apos;s Home Baking accepted your order TK-1412-MB7Q2K.</p>
      </div>
    </div>
  );
}

function VendorMock() {
  const nav = [[LayoutDashboard, "Dashboard"], [ShoppingBag, "Orders"], [Store, "Services"], [Newspaper, "Posts"], [Wallet, "Payouts"]] as const;
  const bars = [38, 52, 44, 61, 58, 72, 80];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[130px_minmax(0,1fr)]">
      <div className="hidden bg-teal-deep p-3 text-white sm:block">
        <p className="mb-3 font-display text-sm font-semibold text-gold">Tarkkash</p>
        {nav.map(([Icon, l], i) => (
          <p key={l} className={cn("mb-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12px]", i === 0 ? "bg-gold text-teal-deep font-semibold" : "text-white/70")}><Icon className="size-3.5" />{l}</p>
        ))}
      </div>
      <div className="bg-cream/60 p-4">
        <p className="font-display text-lg font-semibold">Welcome back, Meera</p>
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {[[Eye, "Profile views", "412"], [Inbox, "Enquiries", "23"], [CheckCircle2, "Bookings", "17"], [IndianRupee, "Earned", "₹18,400"]].map(([Icon, k, v]) => {
            const I = Icon as typeof Eye;
            return (
              <div key={k as string} className="rounded-lg bg-white p-2.5 shadow-sm">
                <p className="flex items-center gap-1 text-[10px] text-slate"><I className="size-3" />{k as string}</p>
                <p className="font-display text-lg font-semibold text-teal-deep">{v as string}</p>
              </div>
            );
          })}
        </div>
        <div className="mt-3 grid gap-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="rounded-lg bg-white p-3 shadow-sm">
            <p className="flex items-center justify-between"><strong>New order</strong><Pill tone="gold"><Bell className="size-3" />Just now</Pill></p>
            <p className="mt-1 text-slate">Birthday cake, 1 kg, chocolate · Sat 5 pm · Kondapur</p>
            <p className="mt-2 flex items-center gap-2"><span className="rounded border border-line px-2 py-0.5">₹1,200</span><span className="text-slate">your price</span></p>
            <p className="mt-3 flex gap-2"><Btn><CheckCircle2 className="size-3" />Accept</Btn><Btn ghost>Decline</Btn></p>
          </div>
          <div className="rounded-lg bg-white p-3 shadow-sm">
            <p className="font-semibold">Enquiries, last 7 weeks</p>
            <div className="mt-3 flex h-20 items-end gap-1.5">
              {bars.map((h, i) => <span key={i} className={cn("flex-1 rounded-t", i === bars.length - 1 ? "bg-gold" : "bg-teal/70")} style={{ height: `${h}%` }} />)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TeamMock() {
  return (
    <div className="space-y-3 bg-cream/60 p-4 sm:p-6">
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <p className="flex items-center justify-between gap-2"><strong>Vendor approval · Meera&apos;s Home Baking</strong><Pill tone="gold"><Clock className="size-3" />1h 40m left</Pill></p>
        <p className="mt-1 text-slate">Meera R. · Home baking · Kondapur · applied 20 min ago</p>
        <p className="mt-3 flex flex-wrap gap-2"><Btn ghost><Phone className="size-3" />Call</Btn><Btn ghost><MessageCircle className="size-3" />WhatsApp</Btn><Btn><UserCheck className="size-3" />Approve</Btn></p>
      </div>
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <p className="mb-2 font-semibold">Enquiry queue</p>
        {[["TK-1412-MB7Q2K", "Birthday cake · Kondapur", "new"], ["TK-1412-QX81LA", "Maths tutor · Gachibowli", "Assigned"], ["TK-1312-PA33ZT", "Daily tiffin · Madhapur", "Accepted"]].map(([ref, what, st]) => (
          <div key={ref} className="flex items-center justify-between gap-2 border-t border-line py-2 first:border-0">
            <span className="min-w-0"><strong className="font-mono text-[12px]">{ref}</strong><span className="block truncate text-slate">{what}</span></span>
            {st === "new" ? <Btn>Assign</Btn> : <Pill tone="mint">{st}</Pill>}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 rounded-xl bg-white p-4 shadow-sm">
        <span className="flex items-center gap-2"><Timer className="size-4 text-gold-600" />Post from Meera waiting for review</span>
        <Pill tone="gold">Due in 24 min</Pill>
      </div>
      <p className="flex items-center gap-1.5 text-[12px] text-slate"><BadgeCheck className="size-4 text-teal" />Every action is recorded in the audit log.</p>
    </div>
  );
}
