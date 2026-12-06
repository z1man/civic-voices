"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, Presentation } from "lucide-react";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { fail, type ActionResult } from "@/lib/actions";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, type QuizSummary } from "@/modules/practice/types";
import { createSessionAction, joinSessionAction } from "../actions";
import { TIME_LIMITS, type RoomReference } from "../types";

function useRoomForm(action: (data: FormData) => Promise<ActionResult<RoomReference>>) {
  const router = useRouter();
  return useActionState<ActionResult<RoomReference> | null, FormData>(async (_previous, formData) => {
    try {
      const result = await action(formData);
      if (result.ok) router.push(`/live/${result.data.sessionId}`);
      return result;
    } catch {
      return fail("We couldn't confirm that request. Check your connection and try again.");
    }
  }, null);
}

export function JoinRoomForm({ defaultPin = "" }: { defaultPin?: string }) {
  const [result, action, pending] = useRoomForm(joinSessionAction);
  const error = getFieldError(result, "pin");
  return (
    <form action={action} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="live-pin">Room PIN</Label>
        <Input
          id="live-pin"
          name="pin"
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          minLength={6}
          maxLength={6}
          autoComplete="off"
          placeholder="000000"
          defaultValue={defaultPin}
          required
          disabled={pending}
          aria-invalid={!!error}
          aria-describedby={error ? "live-pin-help live-pin-error" : "live-pin-help"}
          className="h-16 text-center font-mono text-3xl tracking-[0.28em] sm:text-4xl"
        />
        <p id="live-pin-help" className="text-sm text-muted-foreground">Enter the six digits on your host&apos;s screen, including any leading zeroes.</p>
        {error && <p id="live-pin-error" className="text-sm text-destructive">{error}</p>}
      </div>
      <FormMessage result={result} success="Room confirmed. Opening your seat…" />
      <SubmitButton size="lg" className="w-full" pendingLabel="Finding your room…">
        Join the quiz <ArrowRight aria-hidden data-icon="inline-end" />
      </SubmitButton>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden />
        Already joined? The same PIN or your recent room brings you back without losing your answers.
      </p>
    </form>
  );
}

export function HostRoomForm({ quizzes }: { quizzes: QuizSummary[] }) {
  const [selectedId, setSelectedId] = useState(quizzes.find((quiz) => quiz.questionCount > 0)?.id ?? "");
  const [result, action, pending] = useRoomForm(createSessionAction);
  const selected = quizzes.find((quiz) => quiz.id === selectedId);
  const quizError = getFieldError(result, "quizId");
  const timeError = getFieldError(result, "timeLimitSeconds");
  return (
    <form action={action} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="live-quiz">Choose a published quiz</Label>
        <NativeSelect
          id="live-quiz"
          name="quizId"
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          disabled={pending}
          required
          aria-invalid={!!quizError}
          aria-describedby="live-quiz-help"
          className="w-full [&_select]:h-11"
        >
          {quizzes.map((quiz) => (
            <NativeSelectOption key={quiz.id} value={quiz.id} disabled={quiz.questionCount === 0}>
              {quiz.title} · {quiz.questionCount} questions
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p id="live-quiz-help" className="text-sm text-muted-foreground">
          {quizError ?? "All question types are included. A frozen copy keeps later edits from changing this room."}
        </p>
      </div>
      {selected && (
        <div className="space-y-2 rounded-xl bg-grape-soft p-4 text-grape-ink">
          <p className="text-xs font-semibold tracking-wide uppercase">
            {CATEGORY_LABELS[selected.category]} · {DIFFICULTY_LABELS[selected.difficulty]}
          </p>
          <p className="font-display text-xl font-semibold">{selected.title}</p>
          <p className="text-sm leading-relaxed">{selected.description}</p>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="live-time">Time for each question</Label>
        <NativeSelect
          id="live-time"
          name="timeLimitSeconds"
          defaultValue="45"
          disabled={pending}
          aria-invalid={!!timeError}
          aria-describedby="live-time-help"
          className="w-full [&_select]:h-11"
        >
          {TIME_LIMITS.map((seconds) => (
            <NativeSelectOption key={seconds} value={seconds}>{seconds} seconds</NativeSelectOption>
          ))}
        </NativeSelect>
        <p id="live-time-help" className="text-sm text-muted-foreground">
          {timeError ?? "Choose a longer window for short answers or when your group needs more reading time."}
        </p>
      </div>
      <FormMessage result={result} success="Your lobby is ready. Opening host controls…" />
      <SubmitButton size="lg" className="w-full sm:w-auto" pendingLabel="Preparing the lobby…" disabled={!selected}>
        <Presentation aria-hidden data-icon="inline-start" /> Create a lobby
      </SubmitButton>
    </form>
  );
}
