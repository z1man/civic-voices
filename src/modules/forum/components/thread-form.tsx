"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Megaphone, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { celebrate } from "@/components/shared/celebrate";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { tone, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { createThreadAction, updateThreadAction, type ThreadActionState } from "../actions";
import { THREAD_BODY_MAX, TITLE_MAX, TITLE_MIN } from "../constants";

export type CategoryOption = {
  slug: string;
  name: string;
  description: string;
  emoji: string;
  tone: Tone;
  staffOnlyThreads: boolean;
};

export type ThreadFormProps =
  | {
      mode: "create";
      categories: CategoryOption[];
      initial: { category: string; title?: string; body?: string };
      /** Pre-moderation applies to this member: explain the review step up front. */
      reviewed: boolean;
      cancelHref: string;
    }
  | {
      mode: "edit";
      initial: { id: string; title: string; body: string };
      reviewed: boolean;
      cancelHref: string;
    };

/** Start a discussion (category, title, Markdown body) or edit your own. */
export function ThreadForm(props: ThreadFormProps) {
  const { mode, reviewed, cancelHref } = props;
  const router = useRouter();
  const id = useId();
  const { state, pending, formProps } = useActionForm<ThreadActionState>(
    mode === "create" ? createThreadAction : updateThreadAction,
    null,
  );
  const [category, setCategory] = useState(props.mode === "create" ? props.initial.category : "");

  useEffect(() => {
    if (!state?.ok) return;
    toast.success(state.message ?? "Saved.");
    if (mode === "create" && state.data.status === "published") void celebrate("burst");
    router.push(`/forum/t/${state.data.id}`);
  }, [state, mode, router]);

  const titleError = getFieldError(state, "title");
  const categoryError = getFieldError(state, "category");

  return (
    <form {...formProps} className="grid gap-7 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
      {props.mode === "edit" && <input type="hidden" name="id" value={props.initial.id} />}
      <FormMessage result={state && !state.ok ? state : null} />

      {props.mode === "create" && (
        <fieldset className="grid gap-3">
          <legend className="mb-3 text-sm font-semibold">
            Category
            <span aria-hidden className="ml-1 text-coral-ink">
              *
            </span>
          </legend>
          <input type="hidden" name="category" value={category} />
          <RadioGroup
            value={category}
            onValueChange={setCategory}
            aria-label="Category"
            aria-describedby={categoryError ? `${id}-category-error` : undefined}
            className="grid gap-2.5 sm:grid-cols-2"
            disabled={pending}
          >
            {props.categories.map((option) => {
              const t = tone(option.tone);
              return (
                <Label
                  key={option.slug}
                  htmlFor={`${id}-${option.slug}`}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-3.5 font-normal transition-colors",
                    "hover:bg-muted/60 has-data-checked:border-primary/45 has-data-checked:bg-primary/6 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40",
                  )}
                >
                  <RadioGroupItem
                    id={`${id}-${option.slug}`}
                    value={option.slug}
                    className="mt-1"
                    aria-invalid={categoryError ? true : undefined}
                  />
                  <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-lg", t.softBg)}>
                    <Emoji name={option.emoji} size={22} decorative />
                  </span>
                  <span className="grid min-w-0 gap-0.5">
                    <span className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
                      {option.name}
                      {option.staffOnlyThreads && (
                        <span className={cn("inline-flex items-center gap-1 text-[0.6875rem] font-semibold", t.text)}>
                          <Megaphone aria-hidden className="size-3" />
                          Staff
                        </span>
                      )}
                    </span>
                    <span className="text-xs leading-relaxed text-muted-foreground">{option.description}</span>
                  </span>
                </Label>
              );
            })}
          </RadioGroup>
          {categoryError && (
            <p id={`${id}-category-error`} role="alert" className="text-sm font-medium text-destructive">
              {categoryError}
            </p>
          )}
        </fieldset>
      )}

      <Field>
        <FieldLabel htmlFor={`${id}-title`} className="text-sm font-semibold">
          Title
          <span aria-hidden className="text-coral-ink">
            *
          </span>
        </FieldLabel>
        <Input
          id={`${id}-title`}
          name="title"
          defaultValue={props.initial.title ?? ""}
          minLength={TITLE_MIN}
          maxLength={TITLE_MAX}
          required
          disabled={pending}
          autoComplete="off"
          placeholder="Ask a question or name your idea"
          className="h-11 text-base"
          aria-invalid={titleError ? true : undefined}
          aria-describedby={`${id}-title-help${titleError ? ` ${id}-title-error` : ""}`}
        />
        <FieldDescription id={`${id}-title-help`}>A clear title helps classmates find your discussion.</FieldDescription>
        {titleError && <FieldError id={`${id}-title-error`}>{titleError}</FieldError>}
      </Field>

      <MarkdownEditor
        name="body"
        label="Your post"
        defaultValue={props.initial.body ?? ""}
        maxLength={THREAD_BODY_MAX}
        rows={10}
        required
        disabled={pending}
        error={getFieldError(state, "body")}
        placeholder="Share what you're thinking about, what you've tried, or what you'd like to hear from others…"
      />

      {reviewed && (
        <p className="flex items-start gap-2.5 rounded-xl bg-secondary p-3.5 text-sm leading-relaxed text-secondary-foreground">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
          {mode === "create"
            ? "A moderator reviews new posts before classmates can see them. Until then, yours shows “Awaiting approval” to you."
            : "Edits are reviewed again before classmates can see them."}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button asChild variant="ghost" size="lg">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined}>
          {pending && <Spinner data-icon="inline-start" aria-hidden />}
          {pending ? (mode === "create" ? "Posting…" : "Saving…") : mode === "create" ? "Post discussion" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
