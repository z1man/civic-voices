"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteSpeechFeedbackAction, deleteSpeechLogAction } from "../actions";

export function DeleteLogButton({ id }: { id: string }) {
  const router = useRouter();
  return <ConfirmDialog destructive title="Delete this speech?"
    description="This permanently deletes the log, its invitations, and all feedback. Previously earned rewards are not taken away."
    confirmLabel="Delete speech" trigger={<Button variant="destructive" size="lg"><Trash2 aria-hidden />Delete speech</Button>}
    onConfirm={async () => {
      const result = await deleteSpeechLogAction(id);
      if (result.ok) router.push("/speech/log");
      return result;
    }} />;
}

export function DeleteFeedbackButton({ id }: { id: string }) {
  return <ConfirmDialog destructive title="Delete your feedback?" description="This removes your review. You can write another while invited, but it will not earn a second reward."
    confirmLabel="Delete feedback" trigger={<Button variant="ghost" size="lg"><Trash2 aria-hidden />Delete my feedback</Button>}
    onConfirm={() => deleteSpeechFeedbackAction(id)} />;
}
