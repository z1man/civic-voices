"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { createDraftAction, type NewDraftState } from "../actions";
import { GENRE_META, WRITING_GENRES, WRITING_LIMITS, type WritingGenre } from "../constants";
import type { PromptCard } from "../queries";

/** Start a piece: from a prompt (the kind and goal come with it), or from a blank page. */
export function NewDraftForm({ id, prompt }: { id: string; prompt: PromptCard | null }) {
  const fieldId = useId();
  const { state, pending, formProps } = useActionForm<NewDraftState>(createDraftAction, null);
  // The page can refresh by itself between a lost answer and the next try. The same id then keeps it from being posted twice.
  const [draftId] = useState(id);
  const [genre, setGenre] = useState<WritingGenre | null>(prompt?.genre ?? null);
  const [goal, setGoal] = useState<string | null>(prompt ? String(prompt.wordTarget) : null);
  // The suggested goal follows the kind of writing until the writer types their own.
  const shownGoal = goal ?? (genre ? String(GENRE_META[genre].defaultTarget) : "");
  const genreError = getFieldError(state, "genre");
  const goalError = getFieldError(state, "wordTarget");
  const titleError = getFieldError(state, "title");

  return (
    <form {...formProps} noValidate className="grid gap-6">
      <input type="hidden" name="id" value={draftId} />
      {prompt && <input type="hidden" name="promptId" value={prompt.id} />}
      {!prompt && (
        <fieldset className="grid gap-3">
          <legend id={`${fieldId}-genre`} className="mb-3 text-sm font-semibold">
            What are you writing?
          </legend>
          <RadioGroup
            name="genre"
            value={genre ?? ""}
            onValueChange={(value) => setGenre(value as WritingGenre)}
            aria-labelledby={`${fieldId}-genre`}
            aria-describedby={genreError ? `${fieldId}-genre-error` : undefined}
            className="gap-2.5 sm:grid-cols-2"
          >
            {WRITING_GENRES.map((option) => {
              const meta = GENRE_META[option];
              return (
                <Label
                  key={option}
                  htmlFor={`${fieldId}-${option}`}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-3.5 leading-snug font-normal transition-colors hover:bg-muted/60",
                    "has-data-checked:border-primary/50 has-data-checked:bg-primary/6",
                  )}
                >
                  <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg", toneClasses(meta.tone).softBg)}>
                    <Emoji name={meta.emoji} size={26} decorative />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{meta.label}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{meta.description}</span>
                  </span>
                  <RadioGroupItem id={`${fieldId}-${option}`} value={option} aria-invalid={genreError ? true : undefined} className="mt-0.5" />
                </Label>
              );
            })}
          </RadioGroup>
          {genreError && (
            <p id={`${fieldId}-genre-error`} role="alert" className="text-sm font-medium text-destructive">
              {genreError}
            </p>
          )}
        </fieldset>
      )}
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <div className="grid content-start gap-2">
          <Label htmlFor={`${fieldId}-title`} className="font-semibold">
            Title <span className="font-normal text-muted-foreground">(you can add it later)</span>
          </Label>
          <Input
            id={`${fieldId}-title`}
            name="title"
            maxLength={WRITING_LIMITS.title}
            autoComplete="off"
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? `${fieldId}-title-error` : undefined}
            className="h-10 bg-card"
          />
          {titleError && (
            <p id={`${fieldId}-title-error`} role="alert" className="text-sm font-medium text-destructive">
              {titleError}
            </p>
          )}
        </div>
        <div className="grid content-start gap-2">
          <Label htmlFor={`${fieldId}-goal`} className="font-semibold">
            Word goal <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id={`${fieldId}-goal`}
            name="wordTarget"
            type="number"
            inputMode="numeric"
            min={WRITING_LIMITS.targetMin}
            max={WRITING_LIMITS.targetMax}
            step={10}
            value={shownGoal}
            onChange={(event) => setGoal(event.target.value)}
            placeholder="No goal"
            aria-invalid={goalError ? true : undefined}
            aria-describedby={goalError ? `${fieldId}-goal-error` : undefined}
            className="h-10 bg-card"
          />
        </div>
        {goalError && (
          <p id={`${fieldId}-goal-error`} role="alert" className="text-sm font-medium text-destructive sm:col-span-2">
            {goalError}
          </p>
        )}
      </div>
      <FormMessage result={state && !state.ok && !genreError && !titleError && !goalError ? state : null} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined}>
          {pending && <Spinner aria-hidden data-icon="inline-start" />}
          Start writing
          {!pending && <ArrowRight aria-hidden data-icon="inline-end" />}
        </Button>
        <Button asChild size="lg" variant="ghost">
          <Link href={prompt ? "/writing/new" : "/writing/prompts"}>{prompt ? "Start without a prompt" : "Browse the prompts"}</Link>
        </Button>
      </div>
    </form>
  );
}
