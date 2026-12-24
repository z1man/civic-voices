"use client";

import { useState } from "react";
import { CircleCheck, CircleX, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { ContentStatus } from "@/lib/moderation/types";
import { moderateContentAction } from "../../actions";
import { NoteDialog } from "../note-dialog";
import { useActionRunner } from "../use-action-runner";

type Decision = Extract<ContentStatus, "hidden" | "rejected">;

const DECISIONS: Record<Decision, { title: string; description: string; confirm: string; placeholder: string }> = {
  hidden: {
    title: "Hide this from members?",
    description: "It disappears for everyone except moderators and the author. You can still approve it later.",
    confirm: "Hide",
    placeholder: "e.g. Off-topic for this space",
  },
  rejected: {
    title: "Don't approve this post?",
    description: "The author gets a gentle, private notice pointing them to the community guidelines. They won't see your note.",
    confirm: "Don't approve",
    placeholder: "e.g. Shares a phone number",
  },
};

/** Approve (one click), hide or don't approve (with an optional note) for one queued item. */
export function ModerationActions({ type, id, title, version }: { type: string; id: string; title: string; version?: string }) {
  const approve = useActionRunner<undefined>();
  const decide = useActionRunner<undefined>();
  const [decision, setDecision] = useState<Decision | null>(null);
  const busy = approve.pending || decide.pending;
  const copy = decision ? DECISIONS[decision] : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        disabled={busy}
        aria-busy={approve.pending || undefined}
        onClick={() => approve.run(() => moderateContentAction({ type, id, status: "published", version }))}
        className="h-10 sm:h-9"
      >
        {approve.pending ? <Spinner aria-hidden data-icon="inline-start" /> : <CircleCheck aria-hidden data-icon="inline-start" />}
        Approve
      </Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => setDecision("hidden")} className="h-10 sm:h-9">
        <EyeOff aria-hidden data-icon="inline-start" />
        Hide
      </Button>
      <Button
        type="button"
        variant="ghost"
        disabled={busy}
        onClick={() => setDecision("rejected")}
        className="h-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:h-9"
      >
        <CircleX aria-hidden data-icon="inline-start" />
        Don&apos;t approve
      </Button>
      {approve.result && !approve.result.ok && (
        <p role="alert" className="w-full text-sm font-medium text-destructive">
          {approve.result.error}
        </p>
      )}
      {decision && copy && (
        <NoteDialog
          key={decision}
          open
          onOpenChange={(open) => {
            if (!open) {
              setDecision(null);
              decide.reset();
            }
          }}
          title={copy.title}
          description={
            <>
              <span className="font-medium text-foreground">“{title}”</span> — {copy.description}
            </>
          }
          confirmLabel={copy.confirm}
          destructive
          notePlaceholder={copy.placeholder}
          pending={decide.pending}
          result={decide.result}
          onConfirm={(note) =>
            decide.run(() => moderateContentAction({ type, id, status: decision, note: note || undefined }), {
              onSuccess: () => setDecision(null),
            })
          }
        />
      )}
    </div>
  );
}
