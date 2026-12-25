"use client";

import { useEffect, useId, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { saveUpdateAction, type UpdateFormState } from "../actions";
import { FEEDBACK_LIMITS, FEEDBACK_STATUS_META, UPDATE_KIND_META, UPDATE_KINDS, type FeedbackStatus, type UpdateKind } from "../constants";

export type UpdateFormValues = { id?: string; title: string; body: string; kind: UpdateKind; items: number[] };
type Linkable = { number: number; title: string; status: FeedbackStatus };

/** Create or edit a "You said, we did" post and link the feedback that inspired it. */
export function UpdateForm({ initial, linkable }: { initial: UpdateFormValues; linkable: Linkable[] }) {
  const router = useRouter();
  const id = useId();
  const { state, pending, formProps } = useActionForm<UpdateFormState>(saveUpdateAction, null);
  const handled = useRef<UpdateFormState>(null);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? "Saved.");
    router.push(`/admin/feedback/updates?saved=${state.data.id}`);
  }, [state, router]);

  const options = [...linkable];
  for (const number of initial.items) {
    if (!options.some((option) => option.number === number)) options.push({ number, title: `Feedback #${number}`, status: "done" });
  }
  const titleError = getFieldError(state, "title");
  const itemsError = getFieldError(state, "items");

  return (
    <form {...formProps} className="grid gap-6 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormMessage result={state && !state.ok ? state : null} />

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Kind of update</legend>
        <div className="flex flex-wrap gap-2">
          {UPDATE_KINDS.map((kind) => (
            <label
              key={kind}
              className="relative inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-card px-4 text-sm font-medium ring-1 ring-foreground/10 hover:bg-muted has-[:checked]:bg-primary/5 has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
            >
              <input type="radio" name="kind" value={kind} defaultChecked={kind === initial.kind} disabled={pending} className="sr-only" />
              <Emoji name={UPDATE_KIND_META[kind].emoji} size={18} decorative />
              {UPDATE_KIND_META[kind].label}
            </label>
          ))}
        </div>
      </fieldset>

      <Field>
        <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
        <Input
          id={`${id}-title`}
          name="title"
          defaultValue={initial.title}
          required
          minLength={3}
          maxLength={FEEDBACK_LIMITS.updateTitle}
          disabled={pending}
          className="h-10"
          placeholder="e.g. The speech timer is easier to read in dark mode"
          aria-invalid={!!titleError}
          aria-describedby={`${id}-title-error`}
        />
        <FieldError id={`${id}-title-error`}>{titleError}</FieldError>
      </Field>

      <MarkdownEditor
        name="body"
        label="What changed"
        defaultValue={initial.body}
        maxLength={FEEDBACK_LIMITS.updateBody}
        rows={8}
        required
        disabled={pending}
        error={getFieldError(state, "body")}
        placeholder="Say what members will notice, in a sentence or two. Thank the people who suggested it (without names)."
        helperText="Members see this on the What's new page. Don't include names — linked members are thanked privately."
      />

      <fieldset className="grid gap-2" aria-describedby={itemsError ? `${id}-items-error` : undefined}>
        <legend className="text-sm font-medium">Feedback that inspired it</legend>
        <p className="text-xs text-muted-foreground">
          Linked members get a notification when this is published. Up to {FEEDBACK_LIMITS.updateItems}.
        </p>
        {options.length ? (
          <ul className="mt-1 grid max-h-80 gap-1 overflow-y-auto rounded-xl p-1 ring-1 ring-foreground/8">
            {options.map((option) => (
              <li key={option.number}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-muted has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
                  <input
                    type="checkbox"
                    name="items"
                    value={option.number}
                    defaultChecked={initial.items.includes(option.number)}
                    disabled={pending}
                    className="size-4 accent-[var(--primary)]"
                  />
                  <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground">#{option.number}</span>
                  <span className="min-w-0 flex-1 truncate">{option.title}</span>
                  <span className={cn("shrink-0 text-xs text-muted-foreground")}>{FEEDBACK_STATUS_META[option.status].label}</span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No feedback yet — you can still post a general update.</p>
        )}
        <FieldError id={`${id}-items-error`}>{itemsError}</FieldError>
      </fieldset>

      <div className="flex flex-wrap justify-end gap-3">
        <Button asChild variant="ghost" size="lg"><Link href="/admin/feedback/updates">Cancel</Link></Button>
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined}>
          {pending && <Spinner aria-hidden data-icon="inline-start" />}
          {initial.id ? "Save changes" : "Save draft"}
        </Button>
      </div>
    </form>
  );
}
