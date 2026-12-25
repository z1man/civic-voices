"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { saveOpportunityAction, type OpportunityFormState } from "../actions";
import { CATEGORY_META, OPPORTUNITY_CATEGORIES, VOLUNTEER_LIMITS as L, type OpportunityCategory } from "../constants";

export type OpportunityFormValues = {
  id: string;
  org: string;
  title: string;
  description: string;
  category: OpportunityCategory;
  ageRequirement: string;
  minAge: number | null;
  maxAge: number | null;
  withAdultUnder: number | null;
  location: string;
  url: string;
  verifiedAt: string;
  notes: string;
};

function Counter({ value, max }: { value: number; max: number }) {
  return (
    <span className={cn("shrink-0 whitespace-nowrap tabular-nums", value > max * 0.9 && "text-sun-ink")}>
      {value.toLocaleString("en-US")} / {max.toLocaleString("en-US")}
    </span>
  );
}

/** Advisor form to add a listing or edit any listing (content listings keep the edits). */
export function OpportunityForm({ initial, defaultVerifiedAt }: { initial?: OpportunityFormValues; defaultVerifiedAt: string }) {
  const id = useId();
  const router = useRouter();
  const { state, pending, formProps } = useActionForm<OpportunityFormState>(saveOpportunityAction, null);
  const handled = useRef<OpportunityFormState>(null);
  const [lengths, setLengths] = useState({ description: initial?.description.length ?? 0, notes: initial?.notes.length ?? 0 });

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    toast.success(state.message ?? "Saved.");
    if (state.data.created) router.push("/admin/volunteer/opportunities");
  }, [state, router]);

  const error = (name: string) => getFieldError(state, name);
  const describe = (name: string, help = false) => [help ? `${id}-${name}-help` : null, `${id}-${name}-error`].filter(Boolean).join(" ");

  return (
    <form {...formProps} noValidate className="grid gap-6">
      {initial && <input type="hidden" name="id" value={initial.id} />}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-org`}>Organization</FieldLabel>
          <Input id={`${id}-org`} name="org" defaultValue={initial?.org} maxLength={L.listingOrg} disabled={pending} className="h-10"
            placeholder="e.g. King County Library System" aria-invalid={!!error("org")} aria-describedby={describe("org")} />
          <FieldError id={`${id}-org-error`}>{error("org")}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-title`}>Role or program</FieldLabel>
          <Input id={`${id}-title`} name="title" defaultValue={initial?.title} maxLength={L.listingTitle} disabled={pending} className="h-10"
            placeholder="e.g. Study Zone volunteer" aria-invalid={!!error("title")} aria-describedby={describe("title")} />
          <FieldError id={`${id}-title-error`}>{error("title")}</FieldError>
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor={`${id}-category`}>Category</FieldLabel>
        <NativeSelect id={`${id}-category`} name="category" defaultValue={initial?.category ?? ""} disabled={pending}
          aria-invalid={!!error("category")} aria-describedby={describe("category")} className="w-full sm:w-72 [&_select]:h-10">
          <NativeSelectOption value="" disabled>Choose a category…</NativeSelectOption>
          {OPPORTUNITY_CATEGORIES.map((category) => (
            <NativeSelectOption key={category} value={category}>
              {CATEGORY_META[category].label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id={`${id}-category-error`}>{error("category")}</FieldError>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${id}-description`}>Description</FieldLabel>
        <Textarea id={`${id}-description`} name="description" rows={3} defaultValue={initial?.description} maxLength={L.listingDescription}
          disabled={pending} onChange={(event) => setLengths((current) => ({ ...current, description: event.target.value.length }))}
          placeholder="One to three original sentences: what volunteers do and why it matters."
          aria-invalid={!!error("description")} aria-describedby={describe("description", true)} />
        <p id={`${id}-description-help`} className="flex justify-between gap-3 text-xs text-muted-foreground">
          <span>Write it in your own words — don&apos;t paste the organization&apos;s text.</span>
          <Counter value={lengths.description} max={L.listingDescription} />
        </p>
        <FieldError id={`${id}-description-error`}>{error("description")}</FieldError>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${id}-age`}>
          Age requirement <span className="font-normal text-muted-foreground">(optional)</span>
        </FieldLabel>
        <Input id={`${id}-age`} name="ageRequirement" defaultValue={initial?.ageRequirement} maxLength={L.listingAge} disabled={pending} className="h-10"
          placeholder="e.g. 15 and older" aria-invalid={!!error("ageRequirement")} aria-describedby={describe("ageRequirement", true)} />
        <FieldDescription id={`${id}-ageRequirement-help`}>As the organization states it. Never guess: if its page doesn&apos;t say, leave this and “Youngest age” empty. Members then read “Check with organization”.</FieldDescription>
        <FieldError id={`${id}-ageRequirement-error`}>{error("ageRequirement")}</FieldError>
      </Field>

      <FieldSet className="gap-4 rounded-xl bg-muted/40 p-4 ring-1 ring-foreground/5 sm:p-5">
        <FieldLegend variant="label" className="mb-0">Age filter</FieldLegend>
        <FieldDescription className="-mt-2">
          Members filter listings by age with these numbers. Leave “Youngest age” empty when no age is posted — the listing then shows under
          “Check first”. Use 0 when there is no minimum.
        </FieldDescription>
        <div className="grid gap-4 sm:grid-cols-3">
          {([
            ["minAge", "Youngest age", initial?.minAge],
            ["maxAge", "Oldest age", initial?.maxAge],
            ["withAdultUnder", "Needs an adult under age", initial?.withAdultUnder],
          ] as const).map(([name, label, value]) => (
            <Field key={name}>
              <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
              <Input id={`${id}-${name}`} name={name} type="number" inputMode="numeric" min={0} max={99} step={1}
                defaultValue={value ?? ""} disabled={pending} className="h-10 tabular-nums" placeholder="—"
                aria-invalid={!!error(name)} aria-describedby={describe(name)} />
              <FieldError id={`${id}-${name}-error`}>{error(name)}</FieldError>
            </Field>
          ))}
        </div>
      </FieldSet>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-location`}>Location</FieldLabel>
          <Input id={`${id}-location`} name="location" defaultValue={initial?.location} maxLength={L.listingLocation} disabled={pending} className="h-10"
            placeholder="e.g. Bellevue, WA" aria-invalid={!!error("location")} aria-describedby={describe("location")} />
          <FieldError id={`${id}-location-error`}>{error("location")}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-verifiedAt`}>Checked on the official page</FieldLabel>
          <Input id={`${id}-verifiedAt`} name="verifiedAt" type="month" defaultValue={initial?.verifiedAt ?? defaultVerifiedAt} disabled={pending}
            className="h-10" placeholder="2026-12" aria-invalid={!!error("verifiedAt")} aria-describedby={describe("verifiedAt")} />
          <FieldError id={`${id}-verifiedAt-error`}>{error("verifiedAt")}</FieldError>
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor={`${id}-url`}>Official page</FieldLabel>
        <Input id={`${id}-url`} name="url" type="url" inputMode="url" defaultValue={initial?.url} maxLength={L.listingUrl} disabled={pending}
          className="h-10" placeholder="https://" aria-invalid={!!error("url")} aria-describedby={describe("url", true)} />
        <FieldDescription id={`${id}-url-help`}>The organization&apos;s own page you used to verify the listing. Members see it as an external link.</FieldDescription>
        <FieldError id={`${id}-url-error`}>{error("url")}</FieldError>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${id}-notes`}>
          Notes <span className="font-normal text-muted-foreground">(optional)</span>
        </FieldLabel>
        <Textarea id={`${id}-notes`} name="notes" rows={3} defaultValue={initial?.notes} maxLength={L.listingNotes} disabled={pending}
          onChange={(event) => setLengths((current) => ({ ...current, notes: event.target.value.length }))}
          placeholder="Permissions, deadlines, background checks, or anything a family should confirm."
          aria-invalid={!!error("notes")} aria-describedby={describe("notes", true)} />
        <p id={`${id}-notes-help`} className="flex justify-between gap-3 text-xs text-muted-foreground">
          <span>No emails or phone numbers — link to the official page instead.</span>
          <Counter value={lengths.notes} max={L.listingNotes} />
        </p>
        <FieldError id={`${id}-notes-error`}>{error("notes")}</FieldError>
      </Field>

      <FormMessage result={state && !state.ok ? state : null} />
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/70 pt-5">
        <Button asChild variant="ghost" size="lg">
          <Link href="/admin/volunteer/opportunities">Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Save aria-hidden data-icon="inline-start" />}
          {pending ? "Saving…" : initial ? "Save changes" : "Add listing"}
        </Button>
      </div>
    </form>
  );
}
