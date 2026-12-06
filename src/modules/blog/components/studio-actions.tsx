"use client";

import { useRouter } from "next/navigation";
import { Flag, Trash2, Undo2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deletePostAction, requestTakedownAction, withdrawPostAction } from "../actions";

export function WithdrawButton({ id }: { id: string }) {
  return (
    <ConfirmDialog
      title="Withdraw it to keep editing?"
      description="Your post leaves the review queue and becomes a private draft again. Submit it again whenever it's ready."
      confirmLabel="Withdraw to edit"
      emoji="memo"
      trigger={
        <Button variant="outline">
          <Undo2 aria-hidden data-icon="inline-start" />
          Withdraw to edit
        </Button>
      }
      onConfirm={() => withdrawPostAction(id)}
    />
  );
}

export function DeletePostButton({ id, label = "Delete post" }: { id: string; label?: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      destructive
      title="Delete this post?"
      description="It's gone for good — this can't be undone."
      confirmLabel="Delete post"
      trigger={
        <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 aria-hidden data-icon="inline-start" />
          {label}
        </Button>
      }
      onConfirm={async () => {
        const result = await deletePostAction(id);
        if (result.ok) router.replace("/studio/blog");
        return result;
      }}
    />
  );
}

export function TakedownButton({ id }: { id: string }) {
  return (
    <ConfirmDialog
      title="Ask to take your post down?"
      description="We'll tell the student leaders and the advisor. A reviewer will unpublish it and send it back to your Blog Studio — usually within a day or two."
      confirmLabel="Ask to take it down"
      emoji="triangular-flag"
      trigger={
        <Button variant="outline">
          <Flag aria-hidden data-icon="inline-start" />
          Ask to take it down
        </Button>
      }
      onConfirm={() => requestTakedownAction(id)}
    />
  );
}
