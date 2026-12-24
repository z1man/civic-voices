"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Lightbulb, LockKeyhole, Sparkles } from "lucide-react";
import { celebrate } from "@/components/shared/celebrate";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { keepForm } from "@/lib/actions";
import { BADGE_MAP } from "@/lib/badges/catalog";
import { rewardText } from "@/lib/reward-text";
import { formatClub } from "@/lib/time";
import { SHOW_COINS } from "@/modules/registry";
import { completeLessonAction } from "../actions";
import type { LessonCompletion, PublicCheck } from "../types";

export function KnowledgeChecks({ account, lessonId, revision, checks, completion, preview, earnsRewards, nextHref, courseHref, skipped, children }: {
  /** Whose page this is. The answers never count for someone who signed in later. */
  account: string;
  lessonId: string;
  revision: number;
  checks: PublicCheck[];
  completion: LessonCompletion | null;
  preview: boolean;
  earnsRewards: boolean;
  nextHref?: string;
  courseHref: string;
  /** At the end of a course: a lesson that is still to do. */
  skipped?: { href: string; title: string };
  /** Shown right under the result once the lesson is complete (the course's certificate). */
  children?: React.ReactNode;
}) {
  const [state, action, pending] = useActionState(keepForm(completeLessonAction), null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const id = useId();
  const result = state?.ok ? state.data : null;
  const saved = result?.completion ?? completion;
  const heading = useRef<HTMLHeadingElement>(null);

  // The form the member just submitted is gone, so take them (and screen readers) to the result.
  useEffect(() => {
    if (!result) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest("section")?.scrollIntoView?.({ block: "start" });
    if (result.courseJustCompleted) void celebrate("stars");
  }, [result]);

  if (saved) {
    return (
      <section aria-labelledby={`${id}-complete`} className="scroll-mt-20 space-y-6 print:hidden" id="knowledge-checks">
        <div className="rounded-2xl border border-leaf/30 bg-leaf-soft p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 aria-hidden className="mt-1 size-6 shrink-0 text-leaf-ink" />
            <div>
              <h2 ref={heading} tabIndex={-1} id={`${id}-complete`} className="font-display text-2xl font-semibold outline-none">Lesson complete. Nicely done.</h2>
              <p role="status" className="mt-2 text-sm leading-relaxed">
                You matched {saved.correct} of {saved.total} answers on your first try. The explanations are part of learning, not a pass/fail test.
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Saved {formatClub(new Date(saved.completedAt), "MMM d, yyyy")} · Your first completion stays saved when you revisit.
              </p>
            </div>
          </div>
          {saved.revision !== revision && <p className="mt-4 text-sm">This lesson has a newer edition. These are the questions and feedback from your original completion.</p>}
          {result && !result.alreadyCompleted && (
            <div className="mt-4 space-y-2 border-t border-leaf/20 pt-4 text-sm">
              {result.courseJustCompleted && <p className="font-semibold">That was the last one: the whole course is complete. Your certificate is waiting below.</p>}
              {rewardText(result.rewards) && (
                <p className="flex items-center gap-2"><Sparkles aria-hidden className="size-4" />{rewardText(result.rewards)} for learning</p>
              )}
              {result.badges.length > 0 && <p>New badges: {result.badges.map((badge) => BADGE_MAP[badge].name).join(", ")}.{SHOW_COINS && " Badge bonuses are saved in your achievements."}</p>}
              {!earnsRewards && <p>Your learning progress is saved. Guest accounts explore without earning rewards.</p>}
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {!nextHref && skipped
              ? <Button asChild className="h-auto min-h-9 py-2 whitespace-normal"><Link href={skipped.href}>Still to do: {skipped.title}<ArrowRight aria-hidden /></Link></Button>
              : <Button asChild><Link href={nextHref ?? courseHref}>{nextHref ? "Next lesson" : "Back to the course"}<ArrowRight aria-hidden /></Link></Button>}
            {(nextHref || skipped) && <Button asChild variant="outline"><Link href={courseHref}>See your course progress</Link></Button>}
          </div>
        </div>
        {children}
        <div className="space-y-4">
          {saved.feedback.map((check, index) => (
            <div key={check.id} className="rounded-xl border border-border bg-card p-5">
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                {check.correct ? <CheckCircle2 aria-hidden className="size-4 text-leaf-ink" /> : <Lightbulb aria-hidden className="size-4 text-sun-ink" />}
                Check {index + 1} · {check.correct ? "You’ve got it" : "An idea to take with you"}
              </p>
              <h3 className="font-sans text-base font-semibold">{check.prompt}</h3>
              <p className="mt-3 text-sm text-muted-foreground">You chose: {check.choices[check.choiceIndex]}</p>
              {!check.correct && <p className="mt-2 text-sm font-medium">A helpful correction: {check.choices[check.answerIndex]}</p>}
              <p className="mt-3 border-l-2 border-primary/40 pl-3 text-sm leading-relaxed">{check.explanation}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby={`${id}-title`} className="scroll-mt-20 rounded-2xl border border-border bg-card p-5 sm:p-7 print:hidden" id="knowledge-checks">
      <p className="text-xs font-semibold tracking-widest text-primary uppercase">Put the idea into practice</p>
      <h2 id={`${id}-title`} className="mt-2 font-display text-2xl font-semibold">Check your understanding</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Choose one answer for each question. Trying all three completes the lesson, and you’ll get an explanation for every answer.
      </p>
      {preview && <p className="mt-4 rounded-lg bg-sun-soft p-3 text-sm text-sun-ink">Staff preview: publish both the course and lesson before learners can complete it.</p>}
      {/* A failed ActionResult still resolves the action; preserve choices across React's form reset. */}
      <form action={action} onReset={(event) => event.preventDefault()} className="mt-6 space-y-7">
        <input type="hidden" name="account" value={account} />
        <input type="hidden" name="lessonId" value={lessonId} />
        <input type="hidden" name="revision" value={revision} />
        {checks.map((check, index) => (
          <fieldset key={check.id} disabled={pending || preview} className="min-w-0 space-y-3">
            <legend className="mb-3 text-base leading-relaxed font-semibold"><span className="mr-2 text-primary">{index + 1}.</span>{check.prompt}</legend>
            <input type="hidden" name="checkId" value={check.id} />
            {check.choices.map((choice, choiceIndex) => (
              <label key={choiceIndex} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-4 py-3 text-sm leading-relaxed hover:bg-muted/50 has-checked:border-primary has-checked:bg-teal-soft has-disabled:cursor-default has-focus-visible:ring-2 has-focus-visible:ring-ring">
                <input type="radio" name={`answer:${check.id}`} value={choiceIndex} required
                  checked={answers[check.id] === choiceIndex}
                  onChange={() => setAnswers((previous) => ({ ...previous, [check.id]: choiceIndex }))}
                  className="mt-1 size-4 shrink-0 accent-primary" />
                <span>{choice}</span>
              </label>
            ))}
          </fieldset>
        ))}
        <FormMessage result={state} />
        {!preview && (
          <div className="space-y-3 border-t border-border pt-5">
            <SubmitButton pendingLabel="Saving your learning…" size="lg" className="h-auto min-h-10 w-full whitespace-normal px-4 py-3 sm:w-auto">Complete lesson &amp; see feedback<ArrowRight aria-hidden /></SubmitButton>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <LockKeyhole aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              Your answers and progress are private. {earnsRewards ? "First completions earn rewards, with daily limits — revisiting never changes your saved result." : "Guest accounts can learn and save progress without earning rewards."}
            </p>
          </div>
        )}
      </form>
    </section>
  );
}
