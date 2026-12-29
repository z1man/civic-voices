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
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { keepForm } from "@/lib/actions";
import { TONES, TONE_LABELS } from "@/lib/tones";
import { createCourseAction, updateCourseAction } from "../actions";
import type { Course } from "../queries";
import { COURSE_EMOJIS, LEVELS, PILLARS, PILLAR_LABELS } from "../types";
import type { CourseInput } from "../validation";
import { titleChange } from "./editor-address";
import { EditorFeedback } from "./editor-feedback";
import { useSavedVersion } from "./editor-version";

export function CourseForm({ course, position = 1, readOnly = false }: {
  course?: Course; position?: number;
  /** The page says why (`PublicCourseNote`). */
  readOnly?: boolean;
}) {
  const [data, setData] = useState<CourseInput>(() => course ? {
    slug: course.slug, title: course.title, summary: course.summary, description: course.description,
    level: course.level, pillar: course.pillar, emoji: course.emoji as CourseInput["emoji"], tone: course.tone,
    position: course.position, sources: course.sources,
  } : {
    slug: "", title: "", summary: "", description: "", level: "beginner", pillar: "speak",
    emoji: "microphone", tone: "teal", position, sources: [],
  });
  const [state, action, pending] = useActionState(keepForm(course ? updateCourseAction.bind(null, course.id) : createCourseAction), null);
  useSavedVersion(state);
  const formRef = useRef<HTMLFormElement>(null);
  useUnsavedText(formRef, state);
  const locked = pending || readOnly;
  const prefix = useId();
  const change = <K extends keyof CourseInput>(key: K, value: CourseInput[K]) => setData((current) => ({ ...current, [key]: value }));
  const invalid = (field: string) => !!getFieldError(state, field);

  if (!course && state?.ok) {
    return <div className="space-y-5 rounded-xl bg-leaf-soft p-6">
      <EditorFeedback state={state} />
      <Button asChild><Link href={`/admin/courses/${state.data.id}`}>Open your course editor<ArrowRight aria-hidden /></Link></Button>
    </div>;
  }

  return (
    <form ref={formRef} action={action} onReset={(event) => event.preventDefault()} className="space-y-6">
      <fieldset disabled={locked} className="min-w-0 space-y-6 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
        <legend className="sr-only">Course details</legend>
        <div>
          <h2 className="font-display text-xl font-semibold">The course at a glance</h2>
          <p className="mt-2 text-sm text-muted-foreground">A clear promise, a short path, and ideas members can put to use.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor={`${prefix}-title`}>Course title</Label>
            <Input id={`${prefix}-title`} name="title" value={data.title}
              onChange={(event) => setData((current) => ({ ...current, ...titleChange(current, event.target.value, !course) }))}
              required minLength={3} maxLength={180} aria-invalid={invalid("title")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-slug`}>Course address</Label>
            <Input id={`${prefix}-slug`} name="slug" value={data.slug} onChange={(event) => change("slug", event.target.value)}
              required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" spellCheck={false} aria-invalid={invalid("slug")} aria-describedby={`${prefix}-slug-help`}
              placeholder="public-speaking-101" />
            <p id={`${prefix}-slug-help`} className="text-xs text-muted-foreground">The last part of the course&apos;s link, in lowercase words with hyphens. {course ? "Old links stop working when you change it." : "It follows the title until you change it."}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-position`}>Library position</Label>
            <Input id={`${prefix}-position`} name="position" type="number" min={1} max={10000} required
              value={data.position || ""} onChange={(event) => change("position", Number(event.target.value))} aria-invalid={invalid("position")} />
            <p className="text-xs text-muted-foreground">Lower numbers come first.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-pillar`}>Subject</Label>
            <NativeSelect className="w-full" id={`${prefix}-pillar`} name="pillar" value={data.pillar}
              onChange={(event) => change("pillar", event.target.value as CourseInput["pillar"])}>
              {PILLARS.map((pillar) => <NativeSelectOption key={pillar} value={pillar}>{PILLAR_LABELS[pillar]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-level`}>Level</Label>
            <NativeSelect className="w-full" id={`${prefix}-level`} name="level" value={data.level}
              onChange={(event) => change("level", event.target.value as CourseInput["level"])}>
              {LEVELS.map((level) => <NativeSelectOption key={level} value={level}>{level === "beginner" ? "Beginner" : "Intermediate"}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-emoji`}>Cover illustration</Label>
            <NativeSelect className="w-full" id={`${prefix}-emoji`} name="emoji" value={data.emoji}
              onChange={(event) => change("emoji", event.target.value as CourseInput["emoji"])}>
              {COURSE_EMOJIS.map((emoji) => <NativeSelectOption key={emoji} value={emoji}>{emoji.replaceAll("-", " ")}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${prefix}-tone`}>Color tone</Label>
            <NativeSelect className="w-full" id={`${prefix}-tone`} name="tone" value={data.tone}
              onChange={(event) => change("tone", event.target.value as CourseInput["tone"])}>
              {TONES.map((tone) => <NativeSelectOption key={tone} value={tone}>{TONE_LABELS[tone]}</NativeSelectOption>)}
            </NativeSelect>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor={`${prefix}-summary`}>Short summary</Label>
            <Textarea id={`${prefix}-summary`} name="summary" value={data.summary} onChange={(event) => change("summary", event.target.value)}
              required minLength={10} maxLength={500} rows={3} aria-invalid={invalid("summary")} />
          </div>
        </div>
        <MarkdownEditor name="description" label="What members will learn" value={data.description}
          onValueChange={(value) => change("description", value)} required minLength={20} maxLength={10000} rows={5}
          error={getFieldError(state, "description")} disabled={locked}
          helperText="Describe the course in a few clear, encouraging sentences. Use original, age-appropriate writing." />
        <section aria-labelledby={`${prefix}-sources`} className="space-y-4 border-t border-border pt-5">
          <div>
            <h3 id={`${prefix}-sources`} className="font-display text-lg font-semibold">Sources &amp; further reading</h3>
            <p className="mt-1 text-sm text-muted-foreground">Add official sources for factual claims about government, history, laws, or research. Use complete HTTPS links.</p>
          </div>
          {data.sources.length === 0 && <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No sources added yet. Pure skills courses may not need references.</p>}
          {data.sources.map((source, index) => (
            <div key={index} className="grid items-end gap-3 rounded-lg border border-border p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <div className="min-w-0 space-y-2">
                <Label htmlFor={`${prefix}-source-title-${index}`}>Source {index + 1} title</Label>
                <Input id={`${prefix}-source-title-${index}`} name="sourceTitle" value={source.title} required maxLength={250}
                  onChange={(event) => change("sources", data.sources.map((item, i) => i === index ? { ...item, title: event.target.value } : item))} />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor={`${prefix}-source-url-${index}`}>Source {index + 1} URL</Label>
                <Input id={`${prefix}-source-url-${index}`} name="sourceUrl" value={source.url} type="url" required maxLength={2000} placeholder="https://"
                  onChange={(event) => change("sources", data.sources.map((item, i) => i === index ? { ...item, url: event.target.value } : item))} />
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove source ${index + 1}`}
                onClick={() => change("sources", data.sources.filter((_, i) => i !== index))}><Trash2 aria-hidden /></Button>
            </div>
          ))}
          <Button type="button" variant="outline" disabled={data.sources.length >= 50}
            onClick={() => change("sources", [...data.sources, { title: "", url: "" }])}><Plus aria-hidden />Add source</Button>
        </section>
      </fieldset>
      <EditorFeedback state={state} />
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Saving course…" size="lg" disabled={readOnly}>{course ? "Save course details" : "Create course draft"}</SubmitButton>
        <Button asChild variant="ghost"><Link href={course ? `/learn/${course.slug}` : "/admin/courses"}>{course ? "Preview course" : "Cancel"}</Link></Button>
      </div>
    </form>
  );
}
