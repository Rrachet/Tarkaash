"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { setVendorStatus } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { ReasonDialog } from "@/components/admin/control-actions";

/** Approve or reject a pending vendor registration. Both notify the vendor by email and WhatsApp. */
export function ApprovalActions({ vendorId, name, readOnly }: { vendorId: string; name: string; readOnly: boolean }) {
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const run = (fn: () => ReturnType<typeof setVendorStatus>, ok: string) => start(async () => {
    const r = await fn();
    if (r.ok) { toast("success", ok); setRejecting(false); router.refresh(); } else toast("error", r.error);
  });
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={readOnly} loading={pending && !rejecting}
        onClick={() => run(() => setVendorStatus(vendorId, "active"), `${name} approved. They've been notified.`)}>
        <CheckCircle2 className="size-4" /> Approve
      </Button>
      <Button size="sm" variant="outline" className="text-danger" disabled={readOnly} onClick={() => setRejecting(true)}>
        <XCircle className="size-4" /> Reject
      </Button>
      <ReasonDialog open={rejecting} onClose={() => setRejecting(false)} title={`Reject ${name}`}
        description="Tell the vendor what's missing or why. They get it by email and WhatsApp." confirmLabel="Reject registration" danger
        pending={pending} onConfirm={(reason) => run(() => setVendorStatus(vendorId, "rejected", reason), "Registration rejected")} />
    </div>
  );
}
