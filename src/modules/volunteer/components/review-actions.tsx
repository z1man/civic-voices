"use client";

import { useState } from "react";
import { CircleCheck, CircleX, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rewardPhrase } from "@/lib/reward-text";
import { NoteDialog } from "@/modules/admin/components/note-dialog";
import { useActionRunner } from "@/modules/admin/components/use-action-runner";
import { reviewLogAction } from "../actions";
import type { LogStatus, ReviewDecision } from "../constants";

const COPY: Record<ReviewDecision, { title: string; confirm: string; hint: string; placeholder: string }> = {
  approve: {
    title: "Approve these hours?",
    confirm: "Approve hours",
    hint: "optional — the member sees it",
    placeholder: "e.g. Thank you for helping at the food market!",
  },
  reject: {
    title: "Don't approve these hours?",
    confirm: "Don't approve",
    hint: "required — the member sees it",
    placeholder: "e.g. Please log each Saturday as its own entry.",
  },
};

/** Approve / don't approve (or change an earlier decision) with a note to the member. */
export function ReviewActions({
  id,
  status,
  summary,
  reward,
  version,
}: {
  id: string;
  status: LogStatus;
  /** "Maya R. · 2.5 hours at Hopelink" for the dialog. */
  summary: string;
  reward: { xp: number; coins: number };
  /** `updatedAt` (ISO) of the entry on screen — deciding on a changed entry is refused. */
  version: string;
}) {
  const runner = useActionRunner<{ status: LogStatus }>();
  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const copy = decision ? COPY[decision] : null;
  const description = decision === "approve"
    ? reward.xp > 0 || reward.coins > 0
      ? `${summary}. They earn ${rewardPhrase(reward)} (once per entry) and get a notification.`
      : `${summary}. They were already rewarded for this entry, so no new XP — they still get a notification.`
    : status === "approved"
      ? `${summary}. The hours leave their service record. XP already earned stays — rewards are never taken back.`
      : `${summary}. They get a notification with your note so they can fix it and log it again.`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "approved" && (
        <Button type="button" onClick={() => setDecision("approve")} disabled={runner.pending} className="h-10 sm:h-9">
          <CircleCheck aria-hidden data-icon="inline-start" />
          {status === "rejected" ? "Approve instead" : "Approve"}
        </Button>
      )}
      {status !== "rejected" && (
        <Button
          type="button"
          variant={status === "approved" ? "outline" : "ghost"}
          onClick={() => setDecision("reject")}
          disabled={runner.pending}
          className="h-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:h-9"
        >
          {status === "approved" ? <RotateCcw aria-hidden data-icon="inline-start" /> : <CircleX aria-hidden data-icon="inline-start" />}
          {status === "approved" ? "Change to not approved" : "Don't approve"}
        </Button>
      )}
      {decision && copy && (
        <NoteDialog
          key={decision}
          open
          onOpenChange={(open) => {
            if (!open) {
              setDecision(null);
              runner.reset();
            }
          }}
          title={copy.title}
          description={description}
          confirmLabel={copy.confirm}
          destructive={decision === "reject"}
          noteHint={copy.hint}
          notePlaceholder={copy.placeholder}
          pending={runner.pending}
          result={runner.result}
          onConfirm={(note) =>
            runner.run(() => reviewLogAction({ id, decision, note, version }), {
              onSuccess: () => setDecision(null),
            })
          }
        />
      )}
    </div>
  );
}
