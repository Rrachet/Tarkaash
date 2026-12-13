"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp, MessageCircleQuestion, PlayCircle, X } from "lucide-react";
import { TOUR_STEPS } from "@/lib/content/tour";
import { cn } from "@/lib/cn";

type Msg = { role: "user" | "assistant"; content: string };

const STORE = "tk-assist";
const SUGGESTIONS = [
  "How does Tarkkash work?",
  "How do I list my home bakery?",
  "How fast is vendor approval?",
  "Is it free for customers?",
];
const SHOW = /\[\[show:([a-z0-9-]+)\]\]/g;

/** Splits "[[show:step-id]]" markers out of a reply. */
function parse(text: string) {
  const steps = [...text.matchAll(SHOW)].map((m) => m[1]!).filter((id) => TOUR_STEPS.some((s) => s.id === id));
  return { text: text.replace(SHOW, "").replace(/\[\[[^\]]*$/, "").trim(), steps: [...new Set(steps)] };
}

export function AssistChat({ open, onClose, onShow }: { open: boolean; onClose: () => void; onShow: (stepId: string) => void }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORE);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- session storage is only readable after hydration
      if (saved) setMessages(JSON.parse(saved) as Msg[]);
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-20))); } catch { /* ignore */ }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const send = async (text: string) => {
    const q = text.trim().slice(0, 1000);
    if (!q || busy) return;
    setError(null); setInput(""); setBusy(true);
    const history: Msg[] = [...messages, { role: "user", content: q }];
    setMessages([...history, { role: "assistant", content: "" }]);
    try {
      const res = await fetch("/api/assist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-10), page: pathname }),
      });
      if (!res.ok || !res.body) {
        const msg = res.status === 429
          ? "You've asked a lot of questions in a short time. Please try again in a minute."
          : res.status === 503 ? "Ask Tarkkash is taking a break right now. Please try again later." : "Something went wrong. Please try again.";
        setMessages(history); setError(msg); setInput(q);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let reply = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        setMessages([...history, { role: "assistant", content: reply }]);
      }
      if (!reply.trim()) { setMessages(history); setError("No answer came back. Please try again."); setInput(q); }
    } catch {
      setMessages(history); setError("Couldn't reach Tarkkash. Check your connection and try again."); setInput(q);
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <section role="dialog" aria-label="Ask Tarkkash" aria-modal="false"
      className="fixed inset-x-2 bottom-2 z-[95] flex h-[78vh] flex-col overflow-hidden rounded-2xl bg-white text-ink shadow-[var(--shadow-lift)] ring-1 ring-line sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[560px] sm:max-h-[calc(100vh-40px)] sm:w-[390px]">
      <header className="flex items-center justify-between gap-3 bg-teal-deep px-4 py-3 text-white">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-gold text-teal-deep"><MessageCircleQuestion className="size-5" /></span>
          <div>
            <h2 className="text-base font-semibold leading-tight">Ask Tarkkash</h2>
            <p className="text-[11px] text-white/70">AI assistant · answers can be imperfect</p>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close chat" className="flex size-9 items-center justify-center rounded-full hover:bg-white/10">
          <X className="size-4" />
        </button>
      </header>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-cream/40 p-4" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="rounded-2xl rounded-tl-sm bg-white p-3 text-sm shadow-sm">
              Hi! I can explain how Tarkkash works for customers and for local businesses. What would you like to know?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)}
                  className="rounded-full border border-teal/25 bg-white px-3 py-1.5 text-xs font-semibold text-teal hover:bg-mint">{s}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => {
          if (m.role === "user") {
            return <p key={i} className="ml-auto max-w-[85%] whitespace-pre-line rounded-2xl rounded-tr-sm bg-teal-deep px-3 py-2 text-sm text-white">{m.content}</p>;
          }
          const { text, steps } = parse(m.content);
          return (
            <div key={i} className="max-w-[92%]">
              <p className="whitespace-pre-line rounded-2xl rounded-tl-sm bg-white px-3 py-2 text-sm leading-relaxed shadow-sm">
                {text || <span className="inline-flex gap-1" aria-label="Thinking"><Dot /><Dot d={150} /><Dot d={300} /></span>}
              </p>
              {steps.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {steps.map((id) => (
                    <button key={id} type="button" onClick={() => { onShow(id); onClose(); }}
                      className="inline-flex items-center gap-1 rounded-full bg-gold/25 px-3 py-1 text-xs font-semibold text-teal-deep hover:bg-gold/40">
                      <PlayCircle className="size-3.5" />Show me: {TOUR_STEPS.find((s) => s.id === id)?.title.replace(/^\d+\.\s*/, "")}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {error && <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-medium text-danger">{error}</p>}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex items-end gap-2 border-t border-line p-3">
        <label htmlFor="assist-input" className="sr-only">Your question</label>
        <textarea id="assist-input" ref={inputRef} rows={1} value={input} maxLength={1000}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
          placeholder="Ask about customers, vendors, pricing…"
          className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-line px-3 py-2.5 text-sm focus:border-teal focus:outline-none" />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Send"
          className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal-deep text-white transition hover:bg-teal disabled:opacity-40")}>
          <ArrowUp className="size-4" />
        </button>
      </form>
    </section>
  );
}

function Dot({ d = 0 }: { d?: number }) {
  return <span className="size-1.5 animate-bounce rounded-full bg-slate/60 motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />;
}
