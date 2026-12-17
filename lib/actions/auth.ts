"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { fail, type ActionResult } from "@/lib/errors";
import { fieldErrors } from "@/lib/validation";
import { homeFor, safeNext, type AppRole } from "@/lib/routes";
import { accountFitsSite, isDemoSite, wrongSiteMessage, LIVE_URL } from "@/lib/site";

const emailSchema = z.email("Please enter a valid email address.");
const passwordSchema = z.string().min(10, "Use at least 10 characters.").max(72);

/** Signed in but suspended: end the session straight away. */
async function rejectIfBlocked(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("blocked_at, is_demo").eq("id", user.id).single();
  if (data && !accountFitsSite(data.is_demo)) {
    await supabase.auth.signOut();
    return wrongSiteMessage();
  }
  if (!data?.blocked_at) return null;
  await supabase.auth.signOut();
  return "This account has been suspended. Contact Tarkkash support if you think this is a mistake.";
}

async function landingFor(next?: string | null, intent?: "vendor" | "customer"): Promise<string> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return "/login";
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  const role = (data?.role ?? "customer") as AppRole;
  // Signing in as a vendor without an approved listing: the registration form (or its status) comes first,
  // unless this is an existing customer who simply left the Vendor tab selected.
  if (intent === "vendor" && role === "customer" && (!next || next.startsWith("/vendor"))) {
    const [{ count: applications }, { count: customerRecords }] = await Promise.all([
      supabase.from("vendor_members").select("vendor_id", { count: "exact", head: true }).eq("user_id", user.id),
      supabase.from("customers").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    ]);
    if (applications || !customerRecords) return "/vendor/register";
  }
  return safeNext(next, homeFor(role));
}

export async function signIn(input: { email: string; password: string; next?: string; intent?: "vendor" | "customer" }): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password.") }).safeParse(input);
  if (!parsed.success) return fail("Please check the highlighted fields.", fieldErrors(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return fail(error.code === "email_not_confirmed" ? "Please confirm your email first. Check your inbox." : "Email or password is incorrect.");
  const blocked = await rejectIfBlocked();
  if (blocked) return fail(blocked);
  return { ok: true, data: { redirectTo: await landingFor(input.next, input.intent) } };
}

export async function signUp(input: { name: string; email: string; password: string; phone?: string; next?: string }): Promise<ActionResult<{ needsConfirmation: boolean; redirectTo: string }>> {
  const parsed = z.object({
    name: z.string().trim().min(2, "Please enter your name.").max(120),
    email: emailSchema,
    password: passwordSchema,
    phone: z.string().optional(),
  }).safeParse(input);
  if (!parsed.success) return fail("Please check the highlighted fields.", fieldErrors(parsed.error));
  if (isDemoSite()) return fail(`New accounts cannot be created on the demo. Sign up at ${LIVE_URL.replace(/^https?:\/\//, "")}.`);
  const supabase = await createClient();
  const next = safeNext(input.next, "/account");
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.name, phone: parsed.data.phone ?? null },
      emailRedirectTo: `${env.siteUrl}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists") return fail("An account with this email already exists. Try signing in.");
    if (error.code === "weak_password") return fail("Please choose a stronger password.");
    if (error.status === 429) return fail("Too many attempts. Please wait a minute and try again.");
    return fail("We could not create your account. Please try again.");
  }
  return { ok: true, data: { needsConfirmation: !data.session, redirectTo: next } };
}

/** Passwordless sign-in: emails a one-time code and magic link. */
export async function sendSignInCode(input: { email: string; next?: string }): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(input.email);
  if (!parsed.success) return fail("Please enter a valid email address.");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { shouldCreateUser: false, emailRedirectTo: `${env.siteUrl}/auth/callback?next=${encodeURIComponent(safeNext(input.next, "/"))}` },
  });
  // Do not reveal whether the account exists.
  if (error && error.status === 429) return fail("Too many attempts. Please wait a minute and try again.");
  return { ok: true, data: undefined };
}

export async function verifySignInCode(input: { email: string; code: string; next?: string; intent?: "vendor" | "customer" }): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = z.object({ email: emailSchema, code: z.string().regex(/^\d{6,8}$/, "Enter the code from your email.") }).safeParse(input);
  if (!parsed.success) return fail("Please check the highlighted fields.", fieldErrors(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.code, type: "email" });
  if (error) return fail("That code is invalid or has expired.");
  const blocked = await rejectIfBlocked();
  if (blocked) return fail(blocked);
  return { ok: true, data: { redirectTo: await landingFor(input.next, input.intent) } };
}

export async function requestPasswordReset(input: { email: string }): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(input.email);
  if (!parsed.success) return fail("Please enter a valid email address.");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${env.siteUrl}/auth/callback?next=/reset-password/update`,
  });
  if (error && error.status === 429) return fail("Too many attempts. Please wait a minute and try again.");
  return { ok: true, data: undefined };
}

export async function updatePassword(input: { password: string }): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = passwordSchema.safeParse(input.password);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Choose a stronger password.");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return fail("Your reset link has expired. Please request a new one.");
  return { ok: true, data: { redirectTo: await landingFor(null) } };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
