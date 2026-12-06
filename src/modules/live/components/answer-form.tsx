"use client";

import { useState, useTransition, type FormEvent } from "react";
import { CheckCircle2, LockKeyhole, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { PublicQuestion, QuizAnswer } from "@/modules/practice/types";
import { submitAnswerAction } from "../actions";

export function AnswerForm({
  sessionId,
  questionIndex,
  question,
  locked,
  closed,
  disconnected,
  onSaved,
}: {
  sessionId: string;
  questionIndex: number;
  question: PublicQuestion;
  locked: boolean;
  closed: boolean;
  disconnected: boolean;
  onSaved: () => void;
}) {
  const [answer, setAnswer] = useState<QuizAnswer>(question.type === "multi" ? [] : "");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const disabled = closed || disconnected || pending;
  const hasAnswer = typeof answer === "boolean" || (typeof answer === "string" ? !!answer.trim() : answer.length > 0);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !hasAnswer || locked || accepted) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await submitAnswerAction({ sessionId, questionIndex, questionId: question.id, answer });
        if (result.ok) setAccepted(true);
        else setError(result.error);
      } catch {
        setError("We couldn't confirm your answer. Reconnect and try again while time remains.");
      }
      onSaved();
    });
  }

  if (locked || accepted) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-xl bg-teal-soft p-5 text-teal-ink">
        <CheckCircle2 aria-hidden className="mt-0.5 size-6 shrink-0" />
        <div>
          <p className="font-semibold">Your answer is locked in.</p>
          <p className="mt-1 text-sm">Take a breath. You&apos;ll see your feedback when the host reveals the answer.</p>
        </div>
      </div>
    );
  }

  const choices = question.type === "truefalse"
    ? [{ id: "true", text: "True" }, { id: "false", text: "False" }]
    : question.choices;
  return (
    <form onSubmit={submit} className="space-y-5" aria-label="Your answer">
      <fieldset disabled={disabled} className="space-y-4">
        <legend className="mb-3 text-sm font-medium text-muted-foreground">
          {question.type === "multi" ? "Select every correct answer, then lock in your choices." :
            question.type === "short" ? "Write a short answer in your own words." : "Choose one answer, then lock it in."}
        </legend>
        {question.type === "short" ? (
          <div className="space-y-2">
            <Label htmlFor={`answer-${question.id}`}>Your short answer</Label>
            <Input
              id={`answer-${question.id}`}
              value={typeof answer === "string" ? answer : ""}
              onChange={(event) => setAnswer(event.target.value)}
              maxLength={300}
              autoComplete="off"
              required
              aria-describedby="live-short-help"
              className="min-h-12 text-base"
            />
            <p id="live-short-help" className="text-xs text-muted-foreground">Up to 300 characters. Capitalization and extra spaces don&apos;t matter.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {choices.map((choice, index) => {
              const value = question.type === "truefalse" ? choice.id === "true" : choice.id;
              const checked = Array.isArray(answer) ? answer.includes(choice.id) : answer === value;
              return (
                <label
                  key={choice.id}
                  className={cn(
                    "flex min-h-20 cursor-pointer items-center gap-3 rounded-xl border-2 p-4 text-base leading-relaxed",
                    "transition-colors focus-within:ring-3 focus-within:ring-ring/50 motion-reduce:transition-none",
                    disabled && "cursor-default opacity-65",
                    checked ? "border-primary bg-teal-soft text-teal-ink" : "border-border bg-card hover:bg-muted",
                  )}
                >
                  <input
                    type={question.type === "multi" ? "checkbox" : "radio"}
                    name={`choice-${question.id}`}
                    value={choice.id}
                    checked={checked}
                    className="size-5 shrink-0 accent-primary"
                    onChange={() => {
                      if (question.type === "multi") {
                        setAnswer((previous) => {
                          const selected = Array.isArray(previous) ? previous : [];
                          return selected.includes(choice.id) ? selected.filter((id) => id !== choice.id) : [...selected, choice.id];
                        });
                      } else setAnswer(value);
                    }}
                  />
                  <span><span className="mr-2 font-semibold" aria-hidden>{String.fromCharCode(65 + index)}.</span>{choice.text}</span>
                </label>
              );
            })}
          </div>
        )}
      </fieldset>
      {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {closed ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <LockKeyhole aria-hidden className="size-4" /> Answer time has ended. Let&apos;s learn from the reveal.
        </p>
      ) : (
        <Button type="submit" size="lg" disabled={disabled || !hasAnswer} aria-busy={pending} className="w-full sm:w-auto">
          <Send aria-hidden data-icon="inline-start" /> {pending ? "Confirming your answer…" : "Lock in answer"}
        </Button>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Correct answers earn 500–1,000 points, with a small speed bonus. Keyboard: Tab to choices, Space to select, then submit.
      </p>
    </form>
  );
}
