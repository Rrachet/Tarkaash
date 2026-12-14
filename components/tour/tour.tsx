"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Store, UserRound, X } from "lucide-react";
import { TOURS, availableSteps, type TourKey, type TourStep } from "@/lib/content/tours";
import { markTourSeen } from "@/lib/actions/tours";
import { cn } from "@/lib/cn";

const EVENT = "tk:tour";
const PAD = 10;
const CARD_W = 380;

/** Where each tour lives, so a "Show me around" button elsewhere can open it. */
export const TOUR_PATHS: Record<TourKey, string> = {
  home: "/", customer: "/account", "vendor-register": "/vendor/register", vendor: "/vendor", admin: "/admin",
};

function query(target: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${CSS.escape(target)}"]`);
}

function visible(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth;
}

/** Opens the tour of the page it lives on: from a button, a `?tour=<key>` link, or once for new users. */
export function PageTour({ tourKey, autoStart = false, remember = "account" }: {
  tourKey: TourKey; autoStart?: boolean; remember?: "account" | "browser";
}) {
  const [steps, setSteps] = useState<TourStep[] | null>(null);
  const [index, setIndex] = useState(0);

  const open = useCallback(() => {
    const list = availableSteps(TOURS[tourKey].steps, (t) => !!query(t));
    if (list.length) { setIndex(0); setSteps(list); }
  }, [tourKey]);

  const close = useCallback(() => {
    setSteps(null);
    if (remember === "account") void markTourSeen(tourKey);
    else try { localStorage.setItem(`tk-tour-${tourKey}`, "1"); } catch { /* storage blocked */ }
  }, [remember, tourKey]);

  useEffect(() => {
    const onEvent = (e: Event) => { if ((e as CustomEvent<string>).detail === tourKey) open(); };
    window.addEventListener(EVENT, onEvent);
    const url = new URL(window.location.href);
    let timer = 0;
    if (url.searchParams.get("tour") === tourKey) {
      url.searchParams.delete("tour");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      timer = window.setTimeout(open, 400);
    } else if (autoStart) {
      timer = window.setTimeout(open, 900); // let the page settle and its entrance animations finish
    }
    return () => { window.removeEventListener(EVENT, onEvent); window.clearTimeout(timer); };
  }, [tourKey, autoStart, open]);

  if (!steps) return null;
  return <TourOverlay key={index} tour={tourKey} steps={steps} index={index} onGo={setIndex} onClose={close} />;
}

/** A button that opens a tour: on its own page directly, from anywhere else by going there first. */
export function TourButton({ tourKey, className, children }: { tourKey: TourKey; className?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <button type="button" className={className} onClick={() => {
      if (pathname === TOUR_PATHS[tourKey]) window.dispatchEvent(new CustomEvent(EVENT, { detail: tourKey }));
      else router.push(`${TOUR_PATHS[tourKey]}?tour=${tourKey}`);
    }}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */

type Rect = { top: number; left: number; width: number; height: number };

function TourOverlay({ tour, steps, index, onGo, onClose }: {
  tour: TourKey; steps: TourStep[]; index: number; onGo: (i: number) => void; onClose: () => void;
}) {
  const step = steps[index]!;
  const last = index === steps.length - 1;
  const join = last && TOURS[tour].finish === "join";
  const [rect, setRect] = useState<Rect | null>(null);
  const [vp, setVp] = useState({ w: 1024, h: 768 });
  const [cardH, setCardH] = useState(240);
  const cardRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const next = useCallback(() => (last ? onClose() : onGo(index + 1)), [last, onClose, onGo, index]);
  const back = useCallback(() => index > 0 && onGo(index - 1), [index, onGo]);

  // Find the target (or its fallback), bring it into view and follow it while the page moves.
  useEffect(() => {
    if (!step.target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let lastKey = "";
    let el = query(step.target);
    if (!visible(el) && step.fallback) el = query(step.fallback);
    if (!visible(el)) return;
    const target = el;
    const r0 = target.getBoundingClientRect();
    const fixed = getComputedStyle(target).position === "fixed" || !!target.closest("aside.fixed, header.sticky");
    if (!fixed) {
      const behavior = reduce ? "auto" : "smooth";
      if (window.innerWidth < 640 || r0.height > window.innerHeight * 0.5) {
        window.scrollTo({ top: Math.max(0, window.scrollY + r0.top - 96), behavior });
      } else {
        target.scrollIntoView({ block: "center", behavior });
      }
    } else {
      target.scrollIntoView({ block: "nearest" });
    }
    const follow = () => {
      const r = target.getBoundingClientRect();
      const key = `${Math.round(r.top)}|${Math.round(r.left)}|${Math.round(r.width)}|${Math.round(r.height)}`;
      if (key !== lastKey) { lastKey = key; setRect({ top: r.top, left: r.left, width: r.width, height: r.height }); }
      raf = requestAnimationFrame(follow);
    };
    raf = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(raf);
  }, [step.target, step.fallback]);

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, back, onClose]);

  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, []);

  const spot = rect && {
    top: Math.max(rect.top - PAD, 0),
    left: Math.max(rect.left - PAD, 0),
    width: Math.min(rect.width + PAD * 2, vp.w),
    height: Math.min(rect.height + PAD * 2, vp.h - Math.max(rect.top - PAD, 0)),
  };

  // Card position: beside the spotlight on desktop, docked to the bottom on phones, centred with no target.
  const mobile = vp.w < 640;
  let cardStyle: React.CSSProperties;
  if (mobile) {
    cardStyle = { left: 12, right: 12, bottom: 12 };
  } else if (spot) {
    const below = vp.h - (spot.top + spot.height);
    const left = Math.min(Math.max(spot.left, 16), vp.w - CARD_W - 16);
    if (spot.left + spot.width + CARD_W + 32 < vp.w && spot.height > vp.h * 0.4) {
      cardStyle = { top: Math.min(Math.max(16, spot.top), vp.h - cardH - 16), left: spot.left + spot.width + 16, width: CARD_W };
    } else if (below >= cardH + 24) cardStyle = { top: spot.top + spot.height + 14, left, width: CARD_W };
    else if (spot.top >= cardH + 24) cardStyle = { top: spot.top - 14 - cardH, left, width: CARD_W };
    else cardStyle = { right: 20, bottom: 20, width: CARD_W };
  } else {
    cardStyle = { top: Math.max(16, (vp.h - cardH) / 2), left: Math.max(16, (vp.w - CARD_W - 60) / 2), width: CARD_W + 60 };
  }

  const shade = "fixed z-[80] bg-teal-deep/25 backdrop-blur-[3px]";
  return (
    <div data-tour-active="">
      {spot ? (
        <>
          <div aria-hidden className={shade} style={{ top: 0, left: 0, right: 0, height: spot.top }} />
          <div aria-hidden className={shade} style={{ top: spot.top + spot.height, left: 0, right: 0, bottom: 0 }} />
          <div aria-hidden className={shade} style={{ top: spot.top, left: 0, width: spot.left, height: spot.height }} />
          <div aria-hidden className={shade} style={{ top: spot.top, left: spot.left + spot.width, right: 0, height: spot.height }} />
          {/* Covers the highlighted element so the tour is watched, not clicked through. */}
          <div aria-hidden className="fixed z-[81] rounded-2xl ring-2 ring-gold shadow-[0_0_0_6px_rgba(232,178,60,0.18)] transition-all duration-300 ease-out motion-reduce:transition-none"
            style={spot} />
        </>
      ) : (
        <div aria-hidden className={cn(shade, "inset-0")} />
      )}

      <div ref={cardRef} role="dialog" aria-modal="true" aria-labelledby="tour-title"
        className="fixed z-[90] max-h-[80vh] overflow-y-auto rounded-2xl bg-white p-5 text-ink shadow-[var(--shadow-lift)] ring-1 ring-line"
        style={cardStyle}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ol className="flex gap-1" aria-hidden>
              {steps.map((s, i) => (
                <li key={i} className={cn("h-1.5 rounded-full transition-all", i === index ? "w-5 bg-teal" : i < index ? "w-1.5 bg-teal/50" : "w-1.5 bg-line")} />
              ))}
            </ol>
            <p className="text-xs font-medium text-slate">{TOURS[tour].label} · {index + 1} of {steps.length}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close the tour"
            className="-mr-2 flex size-8 items-center justify-center rounded-full text-slate hover:bg-cream hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        <h2 id="tour-title" ref={headingRef} tabIndex={-1} className="mt-3 text-xl font-semibold leading-snug outline-none">{step.title}</h2>
        <p className="mt-1.5 text-[15px] leading-relaxed text-slate" aria-live="polite">{step.body}</p>

        {join ? (
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Link href="/signup?as=customer" onClick={onClose}
              className="flex items-center gap-2.5 rounded-xl bg-teal-deep px-4 py-3 text-sm font-semibold text-white hover:bg-teal">
              <UserRound className="size-4 shrink-0 text-gold" aria-hidden />Join as a customer
            </Link>
            <Link href="/signup?as=vendor" onClick={onClose}
              className="flex items-center gap-2.5 rounded-xl bg-gold px-4 py-3 text-sm font-semibold text-teal-deep hover:bg-gold-600 hover:text-white">
              <Store className="size-4 shrink-0" aria-hidden />List your business
            </Link>
            <div className="flex items-center justify-between pt-1 sm:col-span-2">
              <button type="button" onClick={back} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-slate hover:bg-cream"><ArrowLeft className="size-4" />Back</button>
              <button type="button" onClick={onClose} className="h-9 rounded-lg px-2 text-sm font-semibold text-slate hover:bg-cream">Maybe later</button>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex items-center justify-between gap-2">
            {last ? <span /> : (
              <button type="button" onClick={onClose} className="h-10 rounded-lg px-1 text-sm font-semibold text-slate hover:text-ink">Skip tour</button>
            )}
            <div className="flex items-center gap-2">
              {index > 0 && (
                <button type="button" onClick={back}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-cream">
                  <ArrowLeft className="size-4" />Back
                </button>
              )}
              <button type="button" onClick={next}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-deep px-4 text-sm font-semibold text-white hover:bg-teal">
                {last ? "Done" : "Next"}{!last && <ArrowRight className="size-4" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
