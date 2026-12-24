"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, CheckCircle2, Lightbulb, LoaderCircle, LockKeyhole } from "lucide-react";
import { celebrate } from "@/components/shared/celebrate";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { tryAction } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { answerQuestionAction } from "../actions";
import type { PracticeAttemptView, PublicQuestion, QuizAnswer } from "../types";

function answerText(question: PublicQuestion, answer: QuizAnswer): string {
  if (typeof answer === "boolean") return answer ? "True" : "False";
  if (question.type === "short") return String(answer);
  const ids = Array.isArray(answer) ? answer : [answer];
  return ids.map((id) => {
    const choice = question.choices.find((item) => item.id === id);
    if (!choice) throw new Error("A quiz answer refers to an unavailable choice.");
    return choice.text;
  }).join("; ");
}

function AnswerChoices({
  question,
  answer,
  onChange,
  disabled,
}: {
  question: PublicQuestion;
  answer: QuizAnswer | null;
  onChange: (answer: QuizAnswer) => void;
  disabled: boolean;
}) {
  if (question.type === "short") {
    return (
      <div className="space-y-2">
        <Label htmlFor={`answer-${question.id}`}>Your answer</Label>
        <Input id={`answer-${question.id}`} value={typeof answer === "string" ? answer : ""}
          onChange={(event) => onChange(event.target.value)} maxLength={300} autoComplete="off"
          disabled={disabled} placeholder="A few words is enough" className="h-12" />
        <p className="text-sm text-muted-foreground">Capitalization and extra spaces do not count against you.</p>
      </div>
    );
  }
  if (question.type === "multi") {
    const selected = Array.isArray(answer) ? answer : [];
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Choose all that apply.</p>
        {question.choices.map((choice) => (
          <Label key={choice.id} htmlFor={`${question.id}-${choice.id}`} className={cn(
            "flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-base leading-relaxed",
            selected.includes(choice.id) ? "border-primary bg-primary/5" : "border-border bg-background hover:bg-muted",
            disabled && "cursor-default",
          )}>
            <Checkbox id={`${question.id}-${choice.id}`} checked={selected.includes(choice.id)} disabled={disabled}
              className="mt-1" onCheckedChange={(checked) => onChange(checked === true
                ? [...selected, choice.id]
                : selected.filter((id) => id !== choice.id))} />
            <span>{choice.text}</span>
          </Label>
        ))}
      </div>
    );
  }
  const choices = question.type === "truefalse"
    ? [{ id: "true", text: "True" }, { id: "false", text: "False" }]
    : question.choices;
  return (
    <RadioGroup value={answer === null ? "" : String(answer)}
      onValueChange={(value) => onChange(question.type === "truefalse" ? value === "true" : value)}
      disabled={disabled} aria-label="Choose one answer" className="gap-3">
      {choices.map((choice) => (
        <Label key={choice.id} htmlFor={`${question.id}-${choice.id}`} className={cn(
          "flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-base leading-relaxed",
          String(answer) === choice.id ? "border-primary bg-primary/5" : "border-border bg-background hover:bg-muted",
          disabled && "cursor-default",
        )}>
          <RadioGroupItem id={`${question.id}-${choice.id}`} value={choice.id} className="mt-1" />
          <span>{choice.text}</span>
        </Label>
      ))}
    </RadioGroup>
  );
}

export function QuizPlayer({ initial }: { initial: PracticeAttemptView }) {
  const [attempt, setAttempt] = useState(initial);
  const [index, setIndex] = useState(initial.completedAt ? initial.total : initial.feedback.length);
  const [answer, setAnswer] = useState<QuizAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const question = attempt.questions[index];
  const feedback = question ? attempt.feedback.find((item) => item.questionId === question.id) : undefined;
  const hasAnswer = typeof answer === "boolean" || (Array.isArray(answer) ? answer.length > 0 : !!answer?.trim());

  if (attempt.completedAt && index >= attempt.total) {
    return (
      <div className="space-y-8">
        <section className="rounded-2xl bg-sky-soft p-6 ring-1 ring-border sm:p-8" aria-labelledby="practice-finished">
          <Emoji name="party-popper" size={56} decorative />
          <h2 id="practice-finished" className="mt-4 font-display text-3xl">Practice makes progress.</h2>
          <p className="mt-2 text-muted-foreground">Every explanation is another tool you can take into the next conversation.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div><p className="text-sm text-muted-foreground">Your result</p><p className="font-display text-3xl">{attempt.correct} / {attempt.total}</p></div>
            <div><p className="text-sm text-muted-foreground">Practice XP earned</p><p className="font-display text-3xl">+{attempt.rewardXp}</p></div>
            <div><p className="text-sm text-muted-foreground">Today&apos;s challenge</p><p className="mt-1 font-medium">{attempt.dailyCompleted ? "Completed" : "Keep learning at your pace"}</p></div>
          </div>
          <p className="mt-5 flex items-center gap-2 text-sm text-muted-foreground"><LockKeyhole aria-hidden className="size-4" />Your results are private, not a public leaderboard.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild><Link href="/practice">Explore another quiz</Link></Button>
            <Button asChild variant="outline"><Link href="/hub">See my progress</Link></Button>
          </div>
        </section>
        <section aria-labelledby="practice-review">
          <h2 id="practice-review" className="mb-4 font-display text-2xl">What you learned</h2>
          <div className="space-y-4">
            {attempt.questions.map((item, position) => {
              const result = attempt.feedback.find((entry) => entry.questionId === item.id);
              if (!result) throw new Error("A completed practice run is missing feedback.");
              return (
                <article key={item.id} className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-border">
                  <p className="text-sm font-medium text-muted-foreground">Question {position + 1} · {result.correct ? "Correct" : "Something to take with you"}</p>
                  <h3 className="mt-2 font-display text-lg">{item.prompt}</h3>
                  <p className="mt-3 text-sm"><span className="font-semibold">Your answer:</span> {answerText(item, result.answer)}</p>
                  {!result.correct && <p className="mt-1 text-sm"><span className="font-semibold">Answer:</span> {answerText(item, result.expected)}</p>}
                  <p className="mt-3 leading-relaxed text-muted-foreground">{result.explanation}</p>
                  {result.source && <a className="mt-3 inline-block text-sm font-medium text-primary underline underline-offset-4" href={result.source} target="_blank" rel="noopener noreferrer">Read the source</a>}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    );
  }
  if (!question) throw new Error("The current practice question is unavailable.");

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>Question {index + 1} of {attempt.total}</span><span>No timer. Take your time.</span>
      </div>
      <Progress value={index / attempt.total * 100} aria-label="Quiz progress" className="mb-6" />
      <form className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-border sm:p-8" onSubmit={(event) => {
        event.preventDefault();
        if (pending || feedback) return;
        if (!hasAnswer || answer === null) {
          setError("Choose or write an answer first.");
          return;
        }
        setError(null);
        startTransition(async () => {
          const result = await tryAction(answerQuestionAction({ attemptId: attempt.id, questionId: question.id, answer }));
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setAttempt(result.data);
        });
      }}>
        <fieldset disabled={pending || !!feedback} className="min-w-0">
          <legend className="mb-6 w-full font-display text-2xl leading-snug">{question.prompt}</legend>
          <AnswerChoices question={question} answer={feedback?.answer ?? answer} onChange={setAnswer} disabled={pending || !!feedback} />
        </fieldset>
        <div className="mt-5"><FormMessage result={error ? { ok: false, error } : null} /></div>
        {feedback ? (
          <div className="mt-6 space-y-5">
            <div role="status" className={cn("rounded-xl p-4", feedback.correct ? "bg-leaf-soft" : "bg-sun-soft")}>
              <p className="flex items-center gap-2 font-semibold">
                {feedback.correct ? <CheckCircle2 aria-hidden className="size-5 text-leaf-ink" /> : <Lightbulb aria-hidden className="size-5 text-sun-ink" />}
                {feedback.correct ? "Nice thinking!" : "Here is something useful to remember"}
              </p>
              {!feedback.correct && <p className="mt-2 text-sm"><strong>Answer:</strong> {answerText(question, feedback.expected)}</p>}
              <p className="mt-2 leading-relaxed">{feedback.explanation}</p>
              {feedback.source && <a href={feedback.source} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-medium underline underline-offset-4">Read the source</a>}
            </div>
            <Button type="button" onClick={() => {
              if (attempt.completedAt && index === attempt.total - 1) void celebrate("stars");
              setIndex(index + 1);
              setAnswer(null);
              setError(null);
            }}>{index === attempt.total - 1 ? "See my results" : "Next question"}<ArrowRight aria-hidden /></Button>
          </div>
        ) : (
          <Button className="mt-2" type="submit" disabled={pending} aria-busy={pending}>
            {pending && <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" />}
            {pending ? "Checking..." : "Check my answer"}
          </Button>
        )}
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">Your answers save after each question. You can leave and resume this run later.</p>
    </div>
  );
}
