"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { applyAsVendor } from "@/lib/actions/vendor";
import { Field, Input, Select, Textarea, FormMessage } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { LOCALITIES } from "@/lib/content/site";
import type { HELP_OPTIONS } from "@/lib/validation";

type Help = (typeof HELP_OPTIONS)[number];
const HELP: { value: Help; label: string }[] = [
  { value: "visibility", label: "Visibility" },
  { value: "enquiries", label: "Enquiries" },
  { value: "promotions", label: "Promotions" },
  { value: "online_profile", label: "Online profile" },
  { value: "other", label: "Other" },
];

type Props = {
  categories: { id: string; name: string }[];
  defaults: { fullName?: string | null; email?: string | null; phone?: string | null };
};

/** Quick vendor registration: the "Quick Vendor Interest Form" fields, in the same order. */
export function VendorRegistrationForm({ categories, defaults }: Props) {
  const [fe, setFe] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [help, setHelp] = useState<Help[]>([]);
  const [pending, start] = useTransition();
  const router = useRouter();

  const toggle = (h: Help) => setHelp((cur) => (cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h]));

  return (
    <form noValidate className="space-y-6" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const g = (k: string) => String(fd.get(k) ?? "");
      setFe({}); setError(null);
      start(async () => {
        const r = await applyAsVendor({
          businessName: g("businessName"), fullName: g("fullName"), phone: g("phone"), categoryId: g("categoryId"),
          city: g("city") || "Hyderabad", locality: g("locality"), address: g("address"), helpWith: help,
          helpOther: g("helpOther"), notes: g("notes"), website: g("website"), consent: fd.get("consent") === "on",
        });
        if (r.ok) router.refresh();
        else { setError(r.error); setFe(r.fieldErrors ?? {}); window.scrollTo({ top: 0, behavior: "smooth" }); }
      });
    }}>
      {error && <FormMessage>{error}</FormMessage>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="1. Business / Brand name" name="businessName" required error={fe.businessName}>
          <Input name="businessName" error={fe.businessName} placeholder="e.g. Meera's Home Baking" autoComplete="organization" />
        </Field>
        <Field label="2. Your name" name="fullName" required error={fe.fullName}>
          <Input name="fullName" placeholder="e.g. Meera Reddy" error={fe.fullName} defaultValue={defaults.fullName ?? ""} autoComplete="name" />
        </Field>
        <Field label="3. Phone / WhatsApp" name="phone" required hint="We confirm your registration and send enquiries here." error={fe.phone}>
          <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" defaultValue={defaults.phone ?? ""} error={fe.phone} />
        </Field>
        <Field label="4. Email" name="email" hint="From your account">
          <Input name="email" type="email" value={defaults.email ?? ""} readOnly className="bg-cream text-slate" />
        </Field>
        <Field label="5. Business category" name="categoryId" required error={fe.categoryId}>
          <Select name="categoryId" defaultValue="" error={fe.categoryId}>
            <option value="" disabled>Select a category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="6. City" name="city" required error={fe.city}>
            <Input name="city" placeholder="e.g. Hyderabad" defaultValue="Hyderabad" error={fe.city} autoComplete="address-level2" />
          </Field>
          <Field label="Locality" name="locality" required error={fe.locality}>
            <Select name="locality" defaultValue="" error={fe.locality}>
              <option value="" disabled>Select</option>
              {LOCALITIES.map((l) => <option key={l}>{l}</option>)}
              <option>Other</option>
            </Select>
          </Field>
        </div>
      </div>

      <Field label="Business address" name="address" required hint="Used only to verify your business. Customers see just your locality." error={fe.address}>
        <Textarea name="address" rows={2} autoComplete="street-address" placeholder="Shop / house no., street, area, PIN code" error={fe.address} />
      </Field>

      <fieldset>
        <legend className="text-sm font-semibold text-ink">7. What would you like help with?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {HELP.map((h) => {
            const on = help.includes(h.value);
            return (
              <button key={h.value} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(h.value)}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition ${on ? "border-teal bg-teal text-white" : "border-line bg-white text-ink hover:border-teal/50"}`}>
                {on ? "✓ " : ""}{h.label}
              </button>
            );
          })}
        </div>
        {help.includes("other") && (
          <Input name="helpOther" className="mt-3" placeholder="Tell us what else you need" aria-label="Other help needed" />
        )}
      </fieldset>

      <Field label="8. Anything else?" name="notes" hint="Your experience, what makes you special, timings, anything we should know." error={fe.notes}>
        <Textarea name="notes" placeholder="e.g. Anything we should know: timings, home studio or shop, how you take orders today." rows={3} error={fe.notes} />
      </Field>

      <Field label="Website / Instagram / social link" name="website" hint="Optional" error={fe.website}>
        <Input name="website" type="url" inputMode="url" placeholder="https://instagram.com/yourbusiness" error={fe.website} />
      </Field>

      <div className="rounded-2xl border border-gold/40 bg-gold-pale/40 p-4">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consent" className="mt-0.5 size-4 accent-teal" />
          <span>
            I confirm these details are correct. I understand that registering does not guarantee a listing or customer enquiries, and that
            participation terms, available services and any fees will be shared clearly before onboarding.
            See the <Link href="/terms" className="font-semibold text-teal underline">terms</Link> and <Link href="/privacy" className="font-semibold text-teal underline">privacy notice</Link>.
          </span>
        </label>
        {fe.consent && <p role="alert" className="mt-2 text-xs font-medium text-danger">{fe.consent}</p>}
      </div>

      <div data-tour="register-submit"><Button type="submit" size="lg" variant="gold" loading={pending} className="w-full">Submit for approval</Button></div>
      <p className="text-center text-xs text-slate">The Tarkkash team verifies every vendor and approves registrations within 2 hours.</p>
    </form>
  );
}
