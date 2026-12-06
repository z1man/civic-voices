"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Eye, Play, Square, Trophy } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { fail, type ActionResult } from "@/lib/actions";
import { controlSessionAction } from "../actions";
import type { HostCommand, LiveSessionView, RoomReference } from "../types";

export function HostControls({
  view,
  disconnected,
  onChanged,
}: {
  view: LiveSessionView;
  disconnected: boolean;
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (view.role === "player" || view.state === "finished" || view.state === "cancelled") return null;
  const lastQuestion = view.questionIndex === view.questionCount - 1;

  async function run(command: HostCommand): Promise<ActionResult<RoomReference>> {
    setError(null);
    try {
      const result = await controlSessionAction({
        sessionId: view.id,
        command,
        expectedVersion: view.version,
        expectedQuestionIndex: view.questionIndex,
        expectedQuestionId: view.questionId,
      });
      if (!result.ok) setError(result.error);
      onChanged();
      return result;
    } catch {
      const message = "We couldn't confirm that control. Reconnect to check the room, then try again.";
      setError(message);
      onChanged();
      return fail(message);
    }
  }

  const disabled = pending || disconnected;
  return (
    <section aria-label="Host controls" className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {view.state === "lobby" ? (
          <Button size="lg" disabled={disabled || view.participantCount === 0} onClick={() => startTransition(async () => { await run("start"); })}>
            <Play aria-hidden data-icon="inline-start" /> {pending ? "Starting…" : "Start quiz"}
          </Button>
        ) : view.state === "question" ? (
          <Button size="lg" disabled={disabled} onClick={() => startTransition(async () => { await run("reveal"); })}>
            <Eye aria-hidden data-icon="inline-start" /> {pending ? "Revealing…" : "Reveal answer"}
          </Button>
        ) : (
          <Button size="lg" disabled={disabled} onClick={() => startTransition(async () => { await run(lastQuestion ? "finish" : "next"); })}>
            {lastQuestion ? <Trophy aria-hidden data-icon="inline-start" /> : <ArrowRight aria-hidden data-icon="inline-start" />}
            {pending ? "Updating the room…" : lastQuestion ? "Finish & show results" : "Next question"}
          </Button>
        )}
        <ConfirmDialog
          title="Close this room early?"
          description="This ends the quiz for everyone without participation rewards. Saved answers stay private, and this room cannot be restarted."
          confirmLabel="Close room"
          destructive
          trigger={<Button variant="ghost" size="lg" disabled={disabled}><Square aria-hidden data-icon="inline-start" /> Close room</Button>}
          onConfirm={() => run("cancel")}
        />
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {view.state === "lobby" ? "Start when everyone has joined. At least one player is needed, and new players cannot join after the start." :
          view.state === "question" ? "Revealing closes answers immediately. The server also closes submissions when the timer reaches zero." :
            "Pause to discuss the explanation. Finish after the final reveal to award participation rewards."}
      </p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
