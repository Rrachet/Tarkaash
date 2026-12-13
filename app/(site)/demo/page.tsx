import { redirect } from "next/navigation";

/** Shareable link to the guided demo: www.tarkkash.com/demo (add ?start=vendor to open a chapter). */
export default async function DemoPage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const { start } = await searchParams;
  const at = start && /^[a-z-]{1,40}$/.test(start) ? start : "1";
  redirect(`/?tour=${at}`);
}
