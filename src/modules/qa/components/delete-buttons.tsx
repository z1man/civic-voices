"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteAnswerAction, deleteQuestionAction } from "../actions";

export function DeleteQuestionButton({ questionId, keepsAnswers }: { questionId: string; keepsAnswers: boolean }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      destructive
      emoji="warning"
      title="Delete your question?"
      description={
        keepsAnswers
          ? "Classmates have already answered, so their answers stay to help others and your question will show as removed. Your words are deleted. This can't be undone."
          : "Your question and any notes you added are deleted for good. This can't be undone."
      }
      confirmLabel="Delete question"
      trigger={
        <Button variant="ghost" size="lg" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 aria-hidden data-icon="inline-start" />
          Delete
        </Button>
      }
      onConfirm={async () => {
        const result = await deleteQuestionAction(questionId);
        if (result.ok && result.data.removed === "hard") router.push("/qa");
        return result;
      }}
    />
  );
}

export function DeleteAnswerButton({ answerId }: { answerId: string }) {
  return (
    <ConfirmDialog
      destructive
      emoji="warning"
      title="Delete your answer?"
      description="It's removed for everyone. Points you already earned stay yours. This can't be undone."
      confirmLabel="Delete answer"
      trigger={
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
          <Trash2 aria-hidden data-icon="inline-start" />
          Delete
        </Button>
      }
      onConfirm={() => deleteAnswerAction(answerId)}
    />
  );
}
