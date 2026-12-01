import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; denied?: string; as?: string }> }) {
  const sp = await searchParams;
  const notice = sp.error === "suspended" ? "This account has been suspended. Contact Tarkkash support if you think this is a mistake." : undefined;
  return <LoginForm next={sp.next} linkError={sp.error === "link"} notice={notice} initialAs={sp.as === "customer" || (sp.next && !sp.next.startsWith("/vendor")) ? "customer" : "vendor"} />;
}
