"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { createSpeechLogAction, updateSpeechLogAction, type LogActionState } from "../actions";
import { SPEECH_TYPES } from "../content";
import type { LogInput } from "../validation";

export function LogForm({ initial, today, editing = false }: { initial: LogInput; today: string; editing?: boolean }) {
  const router = useRouter();
  const { state, pending, formProps } = useActionForm<LogActionState>(editing ? updateSpeechLogAction : createSpeechLogAction, null);
  // The page can refresh by itself between a lost answer and the next try. The same id then keeps it from being posted twice.
  const [id] = useState(initial.id);
  useEffect(() => {
    if (state?.ok) router.push(`/speech/log/${state.data.id}`);
  }, [state, router]);

  return <form {...formProps} className="space-y-6 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
    <input type="hidden" name="id" value={id} />
    <div className="flex gap-3 rounded-xl bg-secondary p-4 text-sm leading-relaxed text-secondary-foreground">
      <LockKeyhole aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>{editing ? "Only you can edit this log. Changes are checked again before invited reviewers can read them." : "Private by default. After saving, you can choose up to five reviewers for this speech. Moderators can review content for safety."} No recordings, photos, or personal contact details.</p>
    </div>
    <FormMessage result={state} />
    <Field>
      <FieldLabel htmlFor="speech-title">Speech title</FieldLabel>
      <Input id="speech-title" name="title" defaultValue={initial.title} minLength={3} maxLength={120} required disabled={pending}
        className="h-10" placeholder="A small idea with a big impact"
        aria-invalid={!!getFieldError(state, "title")} aria-describedby="speech-title-error" />
      <FieldError id="speech-title-error">{getFieldError(state, "title")}</FieldError>
    </Field>
    <div className="grid gap-5 sm:grid-cols-3">
      <Field>
        <FieldLabel htmlFor="speech-type">Speech type</FieldLabel>
        <NativeSelect id="speech-type" name="speechTypeId" className="w-full [&_select]:h-10" defaultValue={initial.speechTypeId} disabled={pending}
          aria-invalid={!!getFieldError(state, "speechTypeId")} aria-describedby="speech-type-error">
          {SPEECH_TYPES.map((type) => <NativeSelectOption key={type.id} value={type.id}>{type.name}</NativeSelectOption>)}
        </NativeSelect>
        <FieldError id="speech-type-error">{getFieldError(state, "speechTypeId")}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor="speech-date">Date spoken · club time</FieldLabel>
        <Input id="speech-date" name="spokenOn" type="date" min="2000-01-01" max={today} defaultValue={initial.spokenOn} required disabled={pending}
          className="h-10" aria-invalid={!!getFieldError(state, "spokenOn")} aria-describedby="speech-date-error" />
        <FieldError id="speech-date-error">{getFieldError(state, "spokenOn")}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor="speech-duration">Duration in seconds</FieldLabel>
        <Input id="speech-duration" name="durationSec" type="number" min={1} max={7200} step={1} defaultValue={initial.durationSec} required disabled={pending}
          className="h-10" aria-invalid={!!getFieldError(state, "durationSec")} aria-describedby="speech-duration-help speech-duration-error" />
        <p id="speech-duration-help" className="text-xs text-muted-foreground">For example, 90 = 1 minute 30 seconds.</p>
        <FieldError id="speech-duration-error">{getFieldError(state, "durationSec")}</FieldError>
      </Field>
    </div>
    <MarkdownEditor name="reflection" label="Your reflection · optional" defaultValue={initial.reflection} maxLength={3000} rows={6}
      disabled={pending} error={getFieldError(state, "reflection")} placeholder="What felt good? What would you like to try next time?"
      helperText="Keep it about your speech. A reviewer you invite will be able to read this reflection, but not other reviewers' feedback." />
    <div className="flex flex-wrap justify-end gap-3">
      <Button asChild variant="ghost" size="lg"><Link href={editing ? `/speech/log/${initial.id}` : "/speech/log"}>Cancel</Link></Button>
      <Button type="submit" size="lg" disabled={pending} aria-busy={pending}>{pending ? "Saving…" : editing ? "Save changes" : "Save private speech"}</Button>
    </div>
  </form>;
}
