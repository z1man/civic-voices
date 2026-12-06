"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteFeedbackAction } from "../actions";

export function DeleteFeedbackButton({ number }: { number: number }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      destructive
      title={`Delete feedback #${number}?`}
      description="This permanently removes the message and its whole conversation for everyone, including the member. Use it for spam, duplicates, or a family's deletion request."
      confirmLabel="Delete feedback"
      trigger={
        <Button variant="ghost" size="lg" className="text-destructive hover:text-destructive">
          <Trash2 aria-hidden data-icon="inline-start" />
          Delete
        </Button>
      }
      onConfirm={async () => {
        const result = await deleteFeedbackAction(number);
        if (result.ok) router.push("/admin/feedback");
        return result;
      }}
    />
  );
}
