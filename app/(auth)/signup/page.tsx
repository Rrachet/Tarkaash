import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";
import { googleSignInEnabled } from "@/lib/supabase/providers";
import { isDemoSite, LIVE_URL } from "@/lib/site";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string; as?: string }> }) {
  const sp = await searchParams;
  if (isDemoSite()) {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <h1 className="text-3xl font-semibold">This is the demo</h1>
        <p className="text-ink/70">New accounts are not created on the demo site. To sign up as a customer or list your business, use the real Tarkkash.</p>
        <ButtonLink href={`${LIVE_URL}/signup${sp.as === "vendor" ? "?as=vendor" : ""}`}>Sign up on tarkkash.com</ButtonLink>
      </div>
    );
  }
  const as = sp.as === "vendor" || sp.next?.startsWith("/vendor") ? "vendor" : "customer";
  // Businesses go on to the registration form once their account exists.
  const next = sp.next ?? (as === "vendor" ? "/vendor/register" : undefined);
  return <SignupForm next={next} as={as} google={await googleSignInEnabled()} />;
}
