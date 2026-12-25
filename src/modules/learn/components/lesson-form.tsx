"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { ArrowRight, Plus, Trash2 } from "lucide-react";
import { getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { SubmitButton } from "@/components/shared/submit-button";
import { useUnsavedText } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { keepForm } from "@/lib/actions";
import { createLessonAction, updateLessonAction } from "../actions";
import type { Lesson } from "../queries";
import type { KnowledgeCheck } from "../types";
import type { LessonInput } from "../validation";
import { titleChange } from "./editor-address";
import { EditorFeedback } from "./editor-feedback";
import { useSavedVersion } from "./editor-version";

export function LessonForm({ courseId, lesson, position = 1, readOnly = false }: {
  courseId: string; lesson?: Lesson; position?: number;
  /** The page says why (`PublicCourseNote`). */
  readOnly?: boolean;
}) {
  const [data, setData] = useState<LessonInput>(() => lesson ? {
    slug: lesson.slug, title: lesson.title, summary: lesson.summary, body: lesson.body,
    minutes: lesson.minutes, position: lesson.position, checks: lesson.checks,
  } : {
    slug: "", title: "", summary: "", body: "", minutes: 10, position,
    checks: Array.from({ length: 3 }, (_, i) => ({
      id: `q${i + 1}`, prompt: "", choices: ["", "", ""], answerIndex: -1, explanation: "",
    })),
  });
  const action = lesson ? updateLessonAction.bind(null, courseId, lesson.id) : createLessonAction.bind(null, courseId);
  const [state, submit, pending] = useActionState(keepForm(action), null);
  useSavedVersion(state);
  const formRef = useRef<HTMLFormElement>(null);
  useUnsavedText(formRef, state);
  const locked = pending || readOnly;
  const prefix = useId();
  const change = <K extends keyof LessonInput>(key: K, value: LessonInput[K]) => setData((current) => ({ ...current, [key]: value }));
  const changeCheck = (index: number, patch: Partial<KnowledgeCheck>) =>
    setData((current) => ({ ...current, checks: current.checks.map((check, i) => i === index ? { ...check, ...patch } : check) }));
  const invalid = (field: string) => !!getFieldError(state, field);

  if (!lesson && state?.ok) {
    return <div className="space-y-5 rounded-xl bg-leaf-soft p-6">
      <EditorFeedback state={state} />
      <Button asChild><Link href={`/admin/courses/${courseId}/lessons/${state.data.id}`}>Review &amp; publish your lesson<ArrowRight aria-hidden /></Link></Button>
    </div>;
  }

  return (
    <form ref={formRef} action={submit} onReset={(event) => event.preventDefault()} className="space-y-6">
      <fieldset disabled={locked} className="min-w-0 space-y-6">
        <legend className="sr-only">Lesson editor</legend>
        <div className="space-y-5 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
          <h2 className="font-display text-xl font-semibold">Shape the lesson</h2>
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-title`}>Lesson title</Label>
            <Input id={`${prefix}-title`} name="title" value={data.title}
              onChange={(event) => setData((current) => ({ ...current, ...titleChange(current, event.target.value, !lesson) }))}
              required minLength={3} maxLength={180} aria-invalid={invalid("title")} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor={`${prefix}-slug`}>Lesson address</Label>
              <Input id={`${prefix}-slug`} name="slug" value={data.slug} onChange={(event) => change("slug", event.target.value)}
                required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" spellCheck={false} aria-invalid={invalid("slug")} placeholder="calm-the-nerves" />
              <p className="text-xs text-muted-foreground">The last part of the lesson&apos;s link, in lowercase words with hyphens. {lesson ? "Old links stop working when you change it." : "It follows the title until you change it."}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-position`}>Position in course</Label>
              <Input id={`${prefix}-position`} name="position" type="number" min={1} max={10000} required
                value={data.position || ""} onChange={(event) => change("position", Number(event.target.value))} aria-invalid={invalid("position")} />
              <p className="text-xs text-muted-foreground">Lower numbers come first.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-minutes`}>Reading + activity minutes</Label>
              <Input id={`${prefix}-minutes`} name="minutes" type="number" min={1} max={120} required
                value={data.minutes || ""} onChange={(event) => change("minutes", Number(event.target.value))} aria-invalid={invalid("minutes")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-summary`}>One-sentence summary</Label>
            <Textarea id={`${prefix}-summary`} name="summary" rows={2} value={data.summary} required minLength={10} maxLength={500}
              onChange={(event) => change("summary", event.target.value)} aria-invalid={invalid("summary")} />
          </div>
          <MarkdownEditor name="body" label="Lesson reading & activity" value={data.body} onValueChange={(value) => change("body", value)}
            required minLength={20} maxLength={30000} rows={18} error={getFieldError(state, "body")} disabled={locked}
            helperText="Start with a hook. Use short sections, a practical “Try it” activity, and key takeaways. Original writing only; no student photos, uploads, or personal information." />
        </div>
        <section aria-labelledby={`${prefix}-checks`} className="space-y-5">
          <div className="pt-2">
            <h2 id={`${prefix}-checks`} className="font-display text-2xl font-semibold">Three checks, three chances to learn</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Give each question three or four distinct choices. Mark one correct answer and explain why. Answer keys stay on the server until a learner submits all checks.
            </p>
          </div>
          {data.checks.map((check, index) => (
            <fieldset key={check.id} className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
              <legend className="px-2 font-display text-lg font-semibold">Check {index + 1}</legend>
              <input type="hidden" name={`check-${index}-id`} value={check.id} />
              <div className="space-y-2">
                <Label htmlFor={`${prefix}-prompt-${index}`}>Question {index + 1}</Label>
                <Textarea id={`${prefix}-prompt-${index}`} name={`check-${index}-prompt`} rows={2} value={check.prompt} required maxLength={1000}
                  onChange={(event) => changeCheck(index, { prompt: event.target.value })} />
              </div>
              <fieldset className="min-w-0 space-y-3">
                <legend className="mb-3 text-sm font-semibold">Choices · select the correct answer</legend>
                {check.choices.map((choice, choiceIndex) => (
                  <div key={choiceIndex} className="flex items-center gap-3 rounded-lg border border-border p-3 has-checked:border-primary has-checked:bg-teal-soft">
                    <label className="flex shrink-0 items-center gap-2 text-sm">
                      <input type="radio" name={`check-${index}-answer`} value={choiceIndex} required
                        checked={check.answerIndex === choiceIndex} onChange={() => changeCheck(index, { answerIndex: choiceIndex })}
                        className="size-4 accent-primary" />
                      <span aria-hidden>{String.fromCharCode(65 + choiceIndex)}</span>
                      <span className="sr-only">Question {index + 1}: choice {choiceIndex + 1} is correct</span>
                    </label>
                    <div className="min-w-0 flex-1">
                      <Label className="sr-only" htmlFor={`${prefix}-choice-${index}-${choiceIndex}`}>Question {index + 1}, choice {choiceIndex + 1}</Label>
                      <Input id={`${prefix}-choice-${index}-${choiceIndex}`} name={`check-${index}-choice`} value={choice} required maxLength={600}
                        onChange={(event) => changeCheck(index, { choices: check.choices.map((item, i) => i === choiceIndex ? event.target.value : item) })} />
                    </div>
                    {choiceIndex === 3 && <Button type="button" variant="ghost" size="icon" aria-label={`Remove question ${index + 1}'s fourth choice`}
                      onClick={() => changeCheck(index, { choices: check.choices.slice(0, 3), answerIndex: check.answerIndex === 3 ? -1 : check.answerIndex })}><Trash2 aria-hidden /></Button>}
                  </div>
                ))}
                {check.choices.length < 4 && <Button type="button" variant="outline" size="sm"
                  onClick={() => changeCheck(index, { choices: [...check.choices, ""] })}><Plus aria-hidden />Add fourth choice</Button>}
              </fieldset>
              <div className="space-y-2">
                <Label htmlFor={`${prefix}-explanation-${index}`}>Explanation {index + 1}</Label>
                <Textarea id={`${prefix}-explanation-${index}`} name={`check-${index}-explanation`} rows={3} value={check.explanation} required maxLength={2000}
                  onChange={(event) => changeCheck(index, { explanation: event.target.value })}
                  placeholder="Explain the idea, not just which letter is right." />
              </div>
            </fieldset>
          ))}
        </section>
      </fieldset>
      <EditorFeedback state={state} />
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Saving lesson…" size="lg" disabled={readOnly}>{lesson ? "Save lesson & checks" : "Create lesson draft"}</SubmitButton>
        <Button asChild variant="ghost"><Link href={`/admin/courses/${courseId}`}>Back to course</Link></Button>
      </div>
    </form>
  );
}
