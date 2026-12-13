import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "node:crypto";
import { z } from "zod";
import { env } from "@/lib/env";
import { ASSIST_SYSTEM_PROMPT } from "@/lib/content/assist-knowledge";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Model for "Ask Tarkkash". Override with ASSIST_MODEL (e.g. claude-haiku-5-5 for lower cost). */
const MODEL = process.env.ASSIST_MODEL || "claude-opus-5-5";
const PER_VISITOR_PER_DAY = Number(process.env.ASSIST_PER_VISITOR_DAILY) || 40;
const SITE_PER_DAY = Number(process.env.ASSIST_DAILY_CAP) || 1500;
const PER_MINUTE = 6;

const bodySchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(4000),
  })).min(1).max(12),
  page: z.string().max(200).optional(),
});

// Short-window limit per server instance; the daily quota below is shared across instances.
const recent = new Map<string, number[]>();
function tooFast(client: string) {
  const now = Date.now();
  const hits = (recent.get(client) ?? []).filter((t) => now - t < 60_000);
  hits.push(now);
  recent.set(client, hits);
  if (recent.size > 5000) recent.clear();
  return hits.length > PER_MINUTE;
}

async function takeQuota(client: string): Promise<boolean> {
  try {
    const res = await fetch(`${env.supabaseUrl}/rest/v1/rpc/assist_take`, {
      method: "POST",
      headers: { apikey: env.supabaseKey, "content-type": "application/json" },
      body: JSON.stringify({ p_client: client, p_per_client: PER_VISITOR_PER_DAY, p_daily: SITE_PER_DAY }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    return res.ok && (await res.json()) === true;
  } catch {
    return false;
  }
}

const json = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return json(503, "Ask Tarkkash is not switched on.");

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(400, "Invalid request.");
  const { messages, page } = parsed.data;
  if (messages[0]!.role !== "user" || messages.at(-1)!.role !== "user") return json(400, "Invalid request.");
  if (messages.at(-1)!.content.length > 1000) return json(400, "Please keep questions under 1,000 characters.");

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || request.headers.get("x-real-ip") || "unknown";
  const client = createHash("sha256").update(`tk-assist:${env.supabaseUrl}:${ip}`).digest("hex").slice(0, 40);
  if (tooFast(client)) return json(429, "Too many questions. Please wait a minute.");
  if (!(await takeQuota(client))) return json(429, "Daily question limit reached. Please try again tomorrow.");

  const anthropic = new Anthropic();
  const history: Anthropic.Beta.BetaMessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));
  if (page && page.startsWith("/")) {
    // Context after the cached system prompt, so the cache prefix stays identical for every visitor.
    history.push({ role: "system", content: `The visitor is currently on the page ${page}.` });
  }

  const stream = anthropic.beta.messages.stream({
    model: MODEL,
    max_tokens: 2048,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: [{ type: "text", text: ASSIST_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: history,
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let wrote = false;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            wrote = true;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" && !wrote) {
          controller.enqueue(encoder.encode("Sorry, I can't help with that. I can answer questions about how Tarkkash works for customers and vendors."));
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode("…"));
        }
      } catch (error) {
        console.error("assist stream failed", error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
        if (!wrote) controller.enqueue(encoder.encode("Sorry, I couldn't answer just now. Please try again in a moment."));
      } finally {
        controller.close();
      }
    },
    cancel() { stream.abort(); },
  });

  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}
