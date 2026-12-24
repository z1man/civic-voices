"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Save } from "lucide-react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { getEmoji } from "@/lib/emoji";
import { TONE_LABELS, tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { saveCollectionAction, type CollectionFormState } from "../actions";
import { COLLECTION_EMOJIS, COLLECTION_TONES, RESOURCE_LIMITS as L } from "../constants";

export type CollectionFormValues = { id: string; title: string; description: string; emoji: string; tone: Tone };

const emojiLabel = (key: string) => {
  const label = getEmoji(key)?.label ?? key.replace(/-/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
};

const SWATCH =
  "relative grid cursor-pointer place-items-center transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/60 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60";

/** Title, description and look of a collection. A new one starts as a draft. */
export function CollectionForm({ initial }: { initial?: CollectionFormValues }) {
  const id = useId();
  const router = useRouter();
  const { state, pending, formProps } = useActionForm<CollectionFormState>(saveCollectionAction, null);
  const handled = useRef<CollectionFormState>(null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [emoji, setEmoji] = useState(initial?.emoji ?? COLLECTION_EMOJIS[0]);
  const [tone, setTone] = useState<Tone>(initial?.tone ?? COLLECTION_TONES[0]);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? "Saved.");
    if (state.data.created) router.push(`/admin/resources/collections/${state.data.id}`);
  }, [state, router]);

  const error = (field: string) => getFieldError(state, field);
  const count = (value: string, max: number) => (
    <span className={cn("shrink-0 text-xs tabular-nums", value.length > max * 0.9 ? "font-semibold text-sun-ink" : "text-muted-foreground")}>
      {value.length}/{max}
      <span className="sr-only"> characters</span>
    </span>
  );

  return (
    <form {...formProps} noValidate className="grid gap-6">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <FormMessage result={state && !state.ok && !error("title") && !error("description") ? state : null} />
      <Field>
        <div className="flex items-baseline justify-between gap-3">
          <FieldLabel htmlFor={`${id}-title`} className="font-semibold">Title</FieldLabel>
          {count(title, L.collectionTitle)}
        </div>
        <Input
          id={`${id}-title`}
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={L.collectionTitle}
          disabled={pending}
          autoComplete="off"
          placeholder="e.g. Get ready for your first debate"
          aria-invalid={!!error("title") || undefined}
          aria-describedby={error("title") ? `${id}-title-error` : undefined}
          className="h-10"
        />
        <FieldError id={`${id}-title-error`}>{error("title")}</FieldError>
      </Field>
      <Field>
        <div className="flex items-baseline justify-between gap-3">
          <FieldLabel htmlFor={`${id}-description`} className="font-semibold">What it helps with</FieldLabel>
          {count(description, L.collectionDescription)}
        </div>
        <Textarea
          id={`${id}-description`}
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={L.collectionDescription}
          rows={3}
          disabled={pending}
          aria-invalid={!!error("description") || undefined}
          aria-describedby={error("description") ? `${id}-description-error` : undefined}
        />
        <FieldError id={`${id}-description-error`}>{error("description")}</FieldError>
      </Field>

      <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-6">
        <span aria-hidden className={cn("grid size-20 place-items-center rounded-2xl", toneClasses(tone).softBg)}>
          <Emoji name={emoji} size={48} decorative />
        </span>
        <div className="grid gap-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Picture</legend>
            <div className="flex flex-wrap gap-1">
              {COLLECTION_EMOJIS.map((key) => (
                <label key={key} title={emojiLabel(key)} className={cn(SWATCH, "size-10 rounded-lg", emoji === key ? "bg-primary/10 ring-2 ring-primary" : "hover:bg-muted")}>
                  <input type="radio" name="emoji" value={key} checked={emoji === key} disabled={pending} onChange={() => setEmoji(key)} aria-label={emojiLabel(key)} className="absolute size-px opacity-0" />
                  <Emoji name={key} size={26} decorative />
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Color</legend>
            <div className="flex flex-wrap gap-2">
              {COLLECTION_TONES.map((name) => (
                <label
                  key={name}
                  title={TONE_LABELS[name]}
                  className={cn(SWATCH, "size-9 rounded-full ring-1 ring-foreground/10", toneClasses(name).tint, tone === name && "ring-2 ring-foreground/70")}
                >
                  <input type="radio" name="tone" value={name} checked={tone === name} disabled={pending} onChange={() => setTone(name)} aria-label={TONE_LABELS[name]} className="absolute size-px opacity-0" />
                  {tone === name && <Check aria-hidden className="size-4" strokeWidth={3} />}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/70 pt-5">
        {!initial && (
          <Button asChild variant="ghost" size="lg">
            <Link href="/admin/resources/collections">Cancel</Link>
          </Button>
        )}
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined} className="px-4">
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Save aria-hidden data-icon="inline-start" />}
          {pending ? "Saving…" : initial ? "Save details" : "Create collection"}
        </Button>
      </div>
    </form>
  );
}
