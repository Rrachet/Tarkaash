"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deletePost } from "@/lib/actions/posts";
import { useToast } from "@/components/ui/toast";

export function DeletePostButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <button type="button" disabled={pending}
      onClick={() => {
        if (!window.confirm("Delete this post? This can't be undone.")) return;
        start(async () => {
          const r = await deletePost(id);
          if (r.ok) { toast("success", "Post deleted"); router.refresh(); } else toast("error", r.error);
        });
      }}
      className="inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline disabled:opacity-50">
      <Trash2 className="size-3.5" />{pending ? "Deleting…" : "Delete"}
    </button>
  );
}
