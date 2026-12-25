"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, GraduationCap, LockKeyhole, Send } from "lucide-react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { CLUB } from "@/config/club";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { createQuestionAction, updateQuestionAction, type QuestionFormState } from "../actions";
import { QA_LIMITS, QA_TAG_META, QA_TAGS, type QaTag } from "../constants";

export type QuestionFormProps = {
  mode: "create" | "edit";
  /** Create: a fresh UUID (idempotent retries). Edit: the question id. */
  id: string;
  defaultValues?: { title: string; body: string; tags: QaTag[]; askAdvisor: boolean };
  /** Pre-selected topic for new questions (from `?tag=`). */
  defaultTag?: QaTag | null;
  /** In-app page the question is about: the details start with a link to it (from `?about=`). */
  about?: string | null;
  cancelHref: string;
};

/** "About this page: …" with a Markdown link that survives parentheses in the path. */
function aboutLine(path: string): string {
  return `About [this page](${path.replace(/\(/g, "%28").replace(/\)/g, "%29")}):\n\n`;
}

export function QuestionForm({ mode, id, defaultValues, defaultTag, about, cancelHref }: QuestionFormProps) {
  const fieldId = useId();
  const router = useRouter();
  const { state, pending, formProps } = useActionForm<QuestionFormState>(mode === "edit" ? updateQuestionAction : createQuestionAction, null);
  const [title, setTitle] = useState(defaultValues?.title ?? "");
  const [tags, setTags] = useState<QaTag[]>(defaultValues?.tags ?? (defaultTag ? [defaultTag] : []));
  const handled = useRef<QuestionFormState>(null);
  // The page can refresh by itself between a lost answer and the next try. The same id then keeps it from being posted twice.
  const [questionId] = useState(id);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (state.data.status === "pending") toast.info(state.message ?? "Saved.");
    else toast.success(state.message ?? "Saved.");
    router.push(`/qa/${state.data.id}`);
  }, [state, router]);

  const titleError = getFieldError(state, "title");
  const bodyError = getFieldError(state, "body");
  const tagsError = getFieldError(state, "tags");
  const generalError = state && !state.ok && !titleError && !bodyError && !tagsError ? state : null;
  const full = tags.length >= QA_LIMITS.maxTags;

  function toggleTag(tag: QaTag, checked: boolean) {
    setTags((current) => (checked ? [...current.filter((item) => item !== tag), tag] : current.filter((item) => item !== tag)));
  }

  return (
    <form {...formProps} className="grid gap-7" noValidate>
      <input type="hidden" name="id" value={questionId} />
      <FormMessage result={generalError} />

      <Field data-invalid={!!titleError || undefined}>
        <FieldLabel htmlFor={`${fieldId}-title`} className="text-sm font-semibold">
          Your question<span aria-hidden className="text-coral-ink">*</span>
        </FieldLabel>
        <Input
          id={`${fieldId}-title`}
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          minLength={QA_LIMITS.titleMin}
          maxLength={QA_LIMITS.titleMax}
          disabled={pending}
          autoFocus={mode === "create"}
          autoComplete="off"
          placeholder="e.g. How do I stop rushing when I give a speech?"
          aria-invalid={!!titleError || undefined}
          aria-describedby={`${fieldId}-title-help ${fieldId}-title-count ${titleError ? `${fieldId}-title-error` : ""}`.trim()}
          className="h-11 bg-card text-base"
        />
        <div className="flex justify-between gap-3">
          <FieldDescription id={`${fieldId}-title-help`} className="text-xs">
            Write it the way you&apos;d ask out loud — specific questions get the best answers.
          </FieldDescription>
          <span id={`${fieldId}-title-count`} className={cn("shrink-0 text-xs tabular-nums text-muted-foreground", title.length > QA_LIMITS.titleMax * 0.9 && "font-semibold text-sun-ink")}>
            {title.length}/{QA_LIMITS.titleMax}
            <span className="sr-only"> characters</span>
          </span>
        </div>
        <FieldError id={`${fieldId}-title-error`}>{titleError}</FieldError>
      </Field>

      <MarkdownEditor
        name="body"
        label={<>Details <span className="font-normal text-muted-foreground">(optional)</span></>}
        defaultValue={defaultValues?.body ?? (about ? aboutLine(about) : "")}
        maxLength={QA_LIMITS.bodyMax}
        rows={6}
        disabled={pending}
        error={bodyError}
        placeholder="What have you tried? What part is confusing? An example helps people answer."
        helperText="Be kind and specific. Keep it private: no full names, addresses, phone numbers, or schedules."
      />

      <fieldset className="grid gap-3" aria-describedby={`${fieldId}-tags-help${tagsError ? ` ${fieldId}-tags-error` : ""}`}>
        <legend className="mb-1 text-sm font-semibold">
          Topics<span aria-hidden className="text-coral-ink">*</span>
        </legend>
        <p id={`${fieldId}-tags-help`} className="text-xs text-muted-foreground">
          Pick one to three so the right people find it. <span className="tabular-nums">{tags.length}/{QA_LIMITS.maxTags} chosen.</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {QA_TAGS.map((tag) => {
            const meta = QA_TAG_META[tag];
            const checked = tags.includes(tag);
            const disabled = pending || (!checked && full);
            const t = tone(meta.tone);
            return (
              <label
                key={tag}
                title={meta.hint}
                className={cn(
                  "relative inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full py-1.5 pr-3.5 pl-2 text-sm font-medium ring-1 transition-colors select-none",
                  "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                  checked ? cn(t.soft, "ring-2", t.ring) : "bg-card text-foreground ring-foreground/12 hover:bg-muted",
                  disabled && !checked && "cursor-not-allowed opacity-50 hover:bg-card",
                )}
              >
                <input
                  type="checkbox"
                  name="tags"
                  value={tag}
                  checked={checked}
                  disabled={disabled}
                  onChange={(event) => toggleTag(tag, event.target.checked)}
                  aria-invalid={!!tagsError || undefined}
                  className="sr-only"
                />
                <Emoji name={meta.emoji} size={20} decorative />
                {meta.label}
                {checked && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
              </label>
            );
          })}
        </div>
        <FieldError id={`${fieldId}-tags-error`}>{tagsError}</FieldError>
      </fieldset>

      <div className="flex items-start gap-3.5 rounded-xl bg-teal-soft/50 p-4 ring-1 ring-teal/20">
        <Switch
          id={`${fieldId}-advisor`}
          name="askAdvisor"
          defaultChecked={defaultValues?.askAdvisor ?? false}
          disabled={pending}
          aria-describedby={`${fieldId}-advisor-help`}
          className="mt-1"
        />
        <div className="grid gap-1">
          <Label htmlFor={`${fieldId}-advisor`} className="flex items-center gap-1.5 text-sm font-semibold text-teal-ink">
            <GraduationCap aria-hidden className="size-4" />
            Ask the advisor
          </Label>
          <p id={`${fieldId}-advisor-help`} className="text-sm leading-relaxed text-muted-foreground">
            {CLUB.advisor.name} gets a notification and can weigh in. Everyone in the club can still read and answer your question.
          </p>
        </div>
      </div>

      <p className="flex gap-2.5 rounded-xl bg-secondary px-3.5 py-3 text-[0.8125rem] leading-relaxed text-secondary-foreground">
        <LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="font-semibold">Members-only.</span> A moderator may check new posts before they appear — you&apos;ll see an
          “Awaiting approval” badge until then.
        </span>
      </p>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border/70 pt-5">
        <Button asChild variant="ghost" size="lg">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Send aria-hidden data-icon="inline-start" />}
          {pending ? (mode === "edit" ? "Saving…" : "Posting…") : mode === "edit" ? "Save changes" : "Post question"}
        </Button>
      </div>
    </form>
  );
}
