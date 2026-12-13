"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, MessageCircleQuestion, Sparkles, X } from "lucide-react";
import { TOUR_CHAPTERS, TOUR_STEPS, firstStepOf, type TourChapter } from "@/lib/content/tour";
import { TourPreviewCard } from "@/components/tour/previews";
import { AssistChat } from "@/components/tour/assist-chat";
import { cn } from "@/lib/cn";

const STORE = "tk-tour";

type TourApi = {
  active: boolean;
  chatEnabled: boolean;
  /** Start at the beginning, a chapter ("customer" | "vendor" | "team") or a step id. */
  start: (at?: string) => void;
  stop: () => void;
  openChat: () => void;
};

const TourContext = createContext<TourApi | null>(null);

export function useTour() {
  return useContext(TourContext);
}

function resolveStart(at?: string): number {
  if (!at || at === "1" || at === "start") return 0;
  if (TOUR_CHAPTERS.some((c) => c.id === at)) return Math.max(0, firstStepOf(at as TourChapter));
  const i = TOUR_STEPS.findIndex((s) => s.id === at);
  return i < 0 ? 0 : i;
}

export function TourProvider({ children, chatEnabled }: { children: React.ReactNode; chatEnabled: boolean }) {
  const [index, setIndex] = useState<number | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const start = useCallback((at?: string) => setIndex(resolveStart(at)), []);
  const stop = useCallback(() => setIndex(null), []);
  const openChat = useCallback(() => { if (chatEnabled) setChatOpen(true); }, [chatEnabled]);

  // Start from a shared link (/?tour=1, ?tour=vendor) or pick up a tour in progress after a refresh.
  useEffect(() => {
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get("tour");
    if (fromUrl) {
      url.searchParams.delete("tour");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is only readable after hydration
      setIndex(resolveStart(fromUrl));
      return;
    }
    try {
      const saved = sessionStorage.getItem(STORE);
      if (saved !== null && TOUR_STEPS[Number(saved)]) setIndex(Number(saved));
    } catch { /* storage blocked: the tour just starts fresh */ }
  }, []);

  useEffect(() => {
    try {
      if (index === null) sessionStorage.removeItem(STORE);
      else sessionStorage.setItem(STORE, String(index));
    } catch { /* ignore */ }
  }, [index]);

  const api: TourApi = { active: index !== null, chatEnabled, start, stop, openChat };

  return (
    <TourContext.Provider value={api}>
      {children}
      {index !== null && (
        <TourOverlay key={index} index={index} onGo={setIndex} onClose={stop} chatEnabled={chatEnabled} onAsk={openChat} />
      )}
      <DemoGuidePill hidden={index !== null || chatOpen} />
      {chatEnabled && (
        <AssistChat open={chatOpen} onClose={() => setChatOpen(false)}
          onShow={(stepId) => { setIndex(resolveStart(stepId)); }} />
      )}
    </TourContext.Provider>
  );
}

/** "Take the tour" button for page content (e.g. the home page hero). */
export function TourStartButton({ className, children, at, style }: { className?: string; children: React.ReactNode; at?: string; style?: React.CSSProperties }) {
  const tour = useTour();
  return (
    <button type="button" onClick={() => tour?.start(at)} className={className} style={style}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 8;
const CARD_W = 380;

function TourOverlay({ index, onGo, onClose, chatEnabled, onAsk }: {
  index: number; onGo: (i: number) => void; onClose: () => void; chatEnabled: boolean; onAsk: () => void;
}) {
  const step = TOUR_STEPS[index]!;
  const pathname = usePathname();
  const router = useRouter();
  const [rect, setRect] = useState<Rect | null>(null);
  const [searching, setSearching] = useState(Boolean(step.target));
  const [vp, setVp] = useState({ w: 1024, h: 768 });
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [cardH, setCardH] = useState(260);

  const last = index === TOUR_STEPS.length - 1;
  const next = useCallback(() => (last ? onClose() : onGo(index + 1)), [last, onClose, onGo, index]);
  const back = useCallback(() => index > 0 && onGo(index - 1), [index, onGo]);

  // Go to the step's page.
  useEffect(() => {
    if (step.path && pathname !== step.path) router.push(step.path);
  }, [step.path, pathname, router]);

  // Find the target, bring it into view and follow it while the page moves.
  // The overlay is keyed by step, so rect and searching start fresh for every step.
  useEffect(() => {
    if (!step.target || (step.path && pathname !== step.path)) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let el: Element | null = null;
    let raf = 0;
    let tries = 0;
    let stopped = false;
    let lastKey = "";

    const follow = () => {
      if (stopped || !el) return;
      const r = el.getBoundingClientRect();
      const key = `${Math.round(r.top)}|${Math.round(r.left)}|${Math.round(r.width)}|${Math.round(r.height)}`;
      if (key !== lastKey) { lastKey = key; setRect({ top: r.top, left: r.left, width: r.width, height: r.height }); }
      raf = requestAnimationFrame(follow);
    };
    const find = () => {
      if (stopped) return;
      el = document.querySelector(`[data-tour="${step.target}"]`);
      if (el) {
        // Short targets sit in the middle of the screen. Tall ones, and everything on phones (where the
        // card is docked at the bottom), sit just under the sticky header.
        const r = el.getBoundingClientRect();
        const behavior = reduce ? "auto" : "smooth";
        if (window.innerWidth < 640 || r.height > window.innerHeight * 0.55) {
          window.scrollTo({ top: Math.max(0, window.scrollY + r.top - 96), behavior });
        } else {
          el.scrollIntoView({ block: "center", behavior });
        }
        setSearching(false);
        follow();
      } else if (++tries < 60) {
        window.setTimeout(find, 120);
      } else {
        setSearching(false); // not on this page: show the card on its own
      }
    };
    const first = window.setTimeout(find, 0);
    return () => { stopped = true; window.clearTimeout(first); cancelAnimationFrame(raf); };
  }, [step.target, step.path, pathname]);

  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const ro = new ResizeObserver(() => setCardH(card.offsetHeight));
    ro.observe(card);
    return () => ro.disconnect();
  }, []);

  // Keyboard: arrows to move, Esc to close. Leave typing in the chat alone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, back, onClose]);

  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [index]);

  // Where the card goes: under or over the highlight on desktop, docked to the bottom on phones.
  const mobile = vp.w < 640;
  let cardStyle: React.CSSProperties;
  if (mobile) {
    cardStyle = { left: 12, right: 12, bottom: 12 };
  } else if (rect) {
    const below = vp.h - (rect.top + rect.height + PAD);
    const above = rect.top - PAD;
    const left = Math.min(Math.max(rect.left, 16), vp.w - CARD_W - 16);
    if (below >= cardH + 16) cardStyle = { top: rect.top + rect.height + PAD + 12, left, width: CARD_W };
    else if (above >= cardH + 16) cardStyle = { top: rect.top - PAD - 12 - cardH, left, width: CARD_W };
    else cardStyle = { right: 20, bottom: 20, width: CARD_W };
  } else {
    cardStyle = { top: Math.max(16, (vp.h - cardH) / 2), left: Math.max(16, (vp.w - CARD_W - 40) / 2), width: CARD_W + 40 };
  }

  const chapter = TOUR_CHAPTERS.find((c) => c.id === step.chapter);
  const spot = rect && {
    top: Math.max(rect.top - PAD, 4),
    left: Math.max(rect.left - PAD, 4),
    width: Math.min(rect.width + PAD * 2, vp.w - 8),
    height: Math.min(rect.height + PAD * 2, vp.h - Math.max(rect.top - PAD, 4) - 4),
  };

  return (
    <div className="tour-root" data-tour-active="">
      {/* Watch-only: the page underneath can be scrolled but not clicked while the tour runs. */}
      <div className={cn("fixed inset-0 z-[80]", !spot && "bg-teal-deep/60 backdrop-blur-[1px]")} aria-hidden onClick={(e) => e.stopPropagation()} />
      {spot && (
        <div aria-hidden className="pointer-events-none fixed z-[81] rounded-2xl ring-4 ring-gold transition-all duration-300 ease-out motion-reduce:transition-none"
          style={{ ...spot, boxShadow: "0 0 0 9999px rgba(4, 38, 40, 0.62)" }} />
      )}

      <div ref={cardRef} role="dialog" aria-modal="false" aria-labelledby="tour-title"
        className="fixed z-[90] max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-5 text-ink shadow-[var(--shadow-lift)] ring-1 ring-line"
        style={cardStyle}>
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-gold-600">
            <Sparkles className="size-3.5" aria-hidden />{chapter ? chapter.label : "Demo tour"}
            <span className="font-normal normal-case tracking-normal text-slate">· {index + 1} of {TOUR_STEPS.length}</span>
          </p>
          <button type="button" onClick={onClose} aria-label="Close the tour"
            className="-mr-2 -mt-2 flex size-9 items-center justify-center rounded-full text-slate hover:bg-cream hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        <h2 id="tour-title" ref={headingRef} tabIndex={-1} className="mt-2 text-xl font-semibold leading-snug outline-none">{step.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate" aria-live="polite">
          {searching ? "Opening the page…" : step.body}
        </p>

        {step.preview && <div className="mt-3"><TourPreviewCard kind={step.preview} /></div>}

        {step.id === "welcome" && (
          <div className="mt-4 grid gap-2">
            {TOUR_CHAPTERS.map((c) => (
              <button key={c.id} type="button" onClick={() => onGo(firstStepOf(c.id))}
                className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-left transition hover:border-teal/40 hover:bg-cream">
                <span><span className="block text-sm font-semibold">{c.label}</span><span className="block text-xs text-slate">{c.blurb}</span></span>
                <ArrowRight className="size-4 text-teal" aria-hidden />
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" onClick={back} disabled={index === 0}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate hover:bg-cream disabled:invisible">
            <ArrowLeft className="size-4" />Back
          </button>
          <div className="flex items-center gap-2">
            {chatEnabled && (
              <button type="button" onClick={onAsk}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-teal hover:bg-cream">
                <MessageCircleQuestion className="size-4" />Ask
              </button>
            )}
            <button type="button" onClick={next}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-deep px-4 text-sm font-semibold text-white hover:bg-teal">
              {last ? "Finish" : "Next"}{!last && <ArrowRight className="size-4" />}
            </button>
          </div>
        </div>

        {step.chapter !== "intro" && (
          <nav aria-label="Tour chapters" className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 text-xs">
            {TOUR_CHAPTERS.map((c) => (
              <button key={c.id} type="button" onClick={() => onGo(firstStepOf(c.id))}
                className={cn("font-semibold hover:underline", step.chapter === c.id ? "text-teal-deep" : "text-slate")}>
                {c.label}
              </button>
            ))}
          </nav>
        )}

        {last && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href="/services" onClick={onClose} className="rounded-xl bg-gold px-3 py-2.5 text-center text-sm font-semibold text-teal-deep hover:bg-gold-600 hover:text-white">Find a service</Link>
            <Link href="/list-your-service" onClick={onClose} className="rounded-xl border border-line px-3 py-2.5 text-center text-sm font-semibold text-teal hover:bg-cream">List your business</Link>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function DemoGuidePill({ hidden }: { hidden: boolean }) {
  const tour = useTour();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (hidden || !tour) return null;
  const raise = pathname.startsWith("/vendors/"); // clear the vendor page's mobile enquiry bar

  return (
    <div className={cn("fixed left-4 z-[60] print:hidden", raise ? "bottom-24 lg:bottom-5" : "bottom-5")}>
      {open && (
        <div role="menu" className="mb-2 w-64 rounded-2xl bg-white p-2 text-ink shadow-[var(--shadow-lift)] ring-1 ring-line">
          <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-widest text-slate">See how Tarkkash works</p>
          <MenuItem onClick={() => { setOpen(false); tour.start(); }}>Take the full tour</MenuItem>
          {TOUR_CHAPTERS.map((c) => (
            <MenuItem key={c.id} onClick={() => { setOpen(false); tour.start(c.id); }}>{c.label}</MenuItem>
          ))}
          {tour.chatEnabled && (
            <MenuItem onClick={() => { setOpen(false); tour.openChat(); }}>
              <span className="inline-flex items-center gap-1.5 text-teal"><MessageCircleQuestion className="size-4" />Ask Tarkkash a question</span>
            </MenuItem>
          )}
        </div>
      )}
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu"
        className="inline-flex h-11 items-center gap-2 rounded-full bg-teal-deep pl-3 pr-4 text-sm font-semibold text-white shadow-[var(--shadow-lift)] ring-2 ring-gold/70 transition hover:bg-teal">
        <Sparkles className="size-4 text-gold" aria-hidden />Demo guide
      </button>
    </div>
  );
}

function MenuItem({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick}
      className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-cream">
      {children}
    </button>
  );
}
