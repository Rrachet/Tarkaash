import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";
import { googleSignInEnabled } from "@/lib/supabase/providers";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string; as?: string }> }) {
  const sp = await searchParams;
  const as = sp.as === "vendor" || sp.next?.startsWith("/vendor") ? "vendor" : "customer";
  // Businesses go on to the registration form once their account exists.
  const next = sp.next ?? (as === "vendor" ? "/vendor/register" : undefined);
  return <SignupForm next={next} as={as} google={await googleSignInEnabled()} />;
}
