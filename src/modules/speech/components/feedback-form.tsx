"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { saveSpeechFeedbackAction, type LogActionState } from "../actions";
import { EVALUATION_RUBRIC } from "../content";
import type { SpeechFeedback } from "../queries";

/** Give feedback, or change it. It stays on screen after sending, and starts empty again once the feedback is deleted. */
export function FeedbackForm({ logId, existing }: { logId: string; existing?: SpeechFeedback }) {
  const { state, pending, formProps } = useActionForm<LogActionState>(saveSpeechFeedbackAction, null);
  const [ratings, setRatings] = useState<Record<string, number>>(existing?.ratings ?? {});
  const [had, setHad] = useState(!!existing);
  const [round, setRound] = useState(0);
  if (had !== !!existing) {
    setHad(!!existing);
    if (!existing) {
      setRound(round + 1);
      setRatings({});
    }
  }
  // The answer comes in at the end of a long form, far below a message at its top.
  useEffect(() => {
    if (state?.ok) toast.success(state.message);
  }, [state]);
  const ratingsError = getFieldError(state, "ratings");
  return <form {...formProps} className="space-y-6 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
    <input type="hidden" name="logId" value={logId} />
    <p className="text-sm leading-relaxed text-muted-foreground">Review the speech, not the person. These are practice cues, not a grade. There is no total score or leaderboard. Only you, the speaker (after approval), and moderators can read this review.</p>
    <FormMessage result={state?.ok ? null : state} />
    <fieldset disabled={pending} className="space-y-4">
      <legend className="mb-4 font-display text-xl font-semibold">Seven ways to grow</legend>
      {ratingsError && <p id="rubric-error" role="alert" className="text-sm text-destructive">Choose a level from 1 to 4 for every criterion.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {EVALUATION_RUBRIC.criteria.map((criterion) => {
          const selected = criterion.levels.find((level) => level.score === ratings[criterion.id]);
          return <div key={criterion.id} className="space-y-3 rounded-xl border p-4">
            <Label htmlFor={`rating-${criterion.id}`} className="font-semibold">{criterion.label}</Label>
            <p id={`rating-help-${criterion.id}`} className="text-sm leading-relaxed text-muted-foreground">{criterion.description}</p>
            <NativeSelect id={`rating-${criterion.id}`} name={`rating:${criterion.id}`} value={ratings[criterion.id] ?? ""} required
              className="w-full [&_select]:h-10" aria-invalid={!!ratingsError} aria-describedby={`rating-help-${criterion.id}${ratingsError ? " rubric-error" : ""}`}
              onChange={(event) => setRatings({ ...ratings, [criterion.id]: Number(event.target.value) })}>
              <NativeSelectOption value="" disabled>Choose a level…</NativeSelectOption>
              {criterion.levels.map((level) => <NativeSelectOption key={level.score} value={level.score}>{level.score} · {level.label}</NativeSelectOption>)}
            </NativeSelect>
            {selected && <p className="text-sm leading-relaxed text-muted-foreground">{selected.description}</p>}
            <details className="text-sm">
              <summary className="min-h-10 cursor-pointer py-2 font-medium text-primary focus-visible:rounded focus-visible:outline-2 focus-visible:outline-ring">Compare all levels</summary>
              <dl className="space-y-3 pt-2">{criterion.levels.map((level) => <div key={level.score}>
                <dt className="font-semibold">{level.score} · {level.label}</dt><dd className="mt-1 leading-relaxed text-muted-foreground">{level.description}</dd>
              </div>)}</dl>
            </details>
          </div>;
        })}
      </div>
    </fieldset>
    {(["glow", "grow", "example"] as const).map((field) => <MarkdownEditor key={`${field}-${round}`} name={field}
      label={field === "glow" ? "Glow · a specific strength" : field === "grow" ? "Grow · one doable next step" : "A moment you noticed"}
      defaultValue={existing?.[field] ?? ""} maxLength={1000} minLength={10} rows={4} required disabled={pending}
      helperText={EVALUATION_RUBRIC.prompts[field]} error={getFieldError(state, field)} />)}
    <p className="text-xs leading-relaxed text-muted-foreground">Keep personal information out of feedback. Edits are screened again. Saving repeatedly does not earn extra rewards.</p>
    <Button type="submit" size="lg" disabled={pending} aria-busy={pending}>{pending ? "Saving feedback…" : existing ? "Save my feedback changes" : "Send kind feedback"}</Button>
  </form>;
}
