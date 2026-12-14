"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";
import { signUp } from "@/lib/actions/auth";
import { Field, Input, Checkbox, FormMessage } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { GoogleButton } from "@/components/auth/google-button";
import { Button } from "@/components/ui/button";

const COPY = {
  customer: { title: "Create your account", lead: "Send enquiries, track every step and save the providers you like. Free for customers.", switchTo: "Run a business? List it instead", href: "/signup?as=vendor" },
  vendor: { title: "List your business on Tarkkash", lead: "First create your account. Next you fill a 2-minute registration form, and the Tarkkash team approves within 2 hours.", switchTo: "Looking for a service? Create a customer account", href: "/signup?as=customer" },
} as const;

export function SignupForm({ next, as = "customer", google = false }: { next?: string; as?: "customer" | "vendor"; google?: boolean }) {
  const copy = COPY[as];
  const [error, setError] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  if (sentTo) {
    return (
      <div className="text-center">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-mint text-success"><MailCheck className="size-8" /></span>
        <h1 className="mt-5 text-3xl font-semibold">Check your inbox</h1>
        <p className="mt-2 text-slate">We sent a confirmation link to <strong className="text-ink">{sentTo}</strong>. Click it to activate your account.</p>
        <Link href="/login" className="mt-6 inline-block font-semibold text-teal hover:underline">Back to sign in</Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-4xl font-semibold">{copy.title}</h1>
      <p className="mt-2 text-slate">{copy.lead}</p>
      {google && (
        <>
          <GoogleButton label="Sign up with Google" className="mt-6" intent={as} next={next} />
          <div className="mt-5 flex items-center gap-4 text-xs font-medium uppercase tracking-widest text-slate" aria-hidden>
            <span className="h-px flex-1 bg-line" /> or with email <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}
      <form className="mt-5 space-y-4" noValidate onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (fd.get("terms") !== "on") { setFe({ terms: "Please accept the terms to continue." }); return; }
        setError(null); setFe({});
        start(async () => {
          const r = await signUp({ name: String(fd.get("name") ?? ""), email: String(fd.get("email") ?? ""), password: String(fd.get("password") ?? ""), phone: String(fd.get("phone") ?? "") || undefined, next });
          if (!r.ok) { setError(r.error); setFe(r.fieldErrors ?? {}); return; }
          if (r.data.needsConfirmation) setSentTo(String(fd.get("email")));
          else { router.push(r.data.redirectTo); router.refresh(); }
        });
      }}>
        {error && <FormMessage>{error}</FormMessage>}
        <Field label="Full name" name="name" required error={fe.name}><Input name="name" placeholder="e.g. Priya Sharma" autoComplete="name" error={fe.name} /></Field>
        <Field label="Email" name="email" required error={fe.email}><Input name="email" placeholder="e.g. you@example.com" type="email" autoComplete="email" error={fe.email} /></Field>
        <Field label="Mobile (optional)" name="phone"><Input name="phone" placeholder="e.g. 98765 43210" type="tel" autoComplete="tel" /></Field>
        <Field label="Password" name="password" required error={fe.password} hint="At least 10 characters.">
          <PasswordInput name="password" placeholder="At least 10 characters" autoComplete="new-password" error={fe.password} />
        </Field>
        <Checkbox name="terms" error={fe.terms} label={<>I agree to the <Link href="/terms" className="font-semibold text-teal underline">terms</Link> and <Link href="/privacy" className="font-semibold text-teal underline">privacy notice</Link>.</>} />
        <Button type="submit" size="lg" loading={pending} className="w-full">{as === "vendor" ? "Create account and continue" : "Create account"}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate">Already have an account? <Link href={as === "vendor" ? "/login?next=/vendor" : "/login?as=customer"} className="font-semibold text-teal hover:underline">Sign in</Link></p>
      <p className="mt-2 text-center text-sm"><Link href={copy.href} className="font-semibold text-teal hover:underline">{copy.switchTo}</Link></p>
    </div>
  );
}
