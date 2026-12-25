"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck, Link2, PenLine, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { useActionForm } from "@/components/auth/use-action-form";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { useUnsavedChanges } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { checkLinkAction, saveClubResourceAction, shareResourceAction, updateResourceAction, type DuplicateLink, type ResourceFormState } from "../actions";
import {
  EDIT_CONFLICT, KIND_META, PAGE_KINDS, RESOURCE_KINDS, RESOURCE_LIMITS as L, RESOURCE_TOPICS, TOPIC_META,
  type ResourceFormat, type ResourceKind, type ResourceTopic,
} from "../constants";
import { cleanUrl } from "../service";
import { KindIcon } from "./kind-icon";

export type ResourceFormValues = {
  format: ResourceFormat;
  kind: ResourceKind | null;
  topic: ResourceTopic | null;
  title: string;
  description: string;
  audience: string;
  url: string;
  body: string;
};

export type ResourceFormProps = {
  /** `share` and `edit` are the member's own resources; `staff` adds or edits any of them. */
  mode: "share" | "edit" | "staff";
  /** Set when editing. */
  id?: string;
  /** When editing: the `resourceVersion` of `initial`. Saving is refused if someone else changed the resource since. */
  version?: string;
  initial?: Partial<ResourceFormValues>;
  /** Someone else has to approve what is saved here. */
  needsApproval: boolean;
  cancelHref: string;
  /** New resources: keep what was typed in this browser tab under this key until it is sent. */
  draftKey?: string;
};

const EMPTY: ResourceFormValues = { format: "link", kind: null, topic: null, title: "", description: "", audience: "", url: "", body: "" };

const STARTERS: Record<(typeof PAGE_KINDS)[number], string> = {
  guide: "Say in a sentence or two what this helps with, and when to use it.\n\n# Steps\n\n1. First step\n2. Second step\n3. Third step\n\n# Example\n\nShow what it looks like when it's done.\n",
  template:
    "Say when to use this template.\n\n| Part | My notes |\n| --- | --- |\n| First part | |\n| Second part | |\n| Third part | |\n\n# Before you finish\n\n- [ ] First thing to check\n- [ ] Second thing to check\n",
};

// ---------------------------------------------------------------------------------------------
// Draft in this browser tab
// ---------------------------------------------------------------------------------------------

function readDraft(key: string): ResourceFormValues | null {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
    return kept && typeof kept === "object" ? { ...EMPTY, ...(kept as Partial<ResourceFormValues>) } : null;
  } catch {
    return null;
  }
}

function writeDraft(key: string, values: ResourceFormValues | null): void {
  try {
    if (values) sessionStorage.setItem(key, JSON.stringify(values));
    else sessionStorage.removeItem(key);
  } catch {
    // Storage can be blocked or full. The form still works without a draft.
  }
}

const isBlank = (values: ResourceFormValues) => (["title", "description", "audience", "url", "body"] as const).every((field) => !values[field].trim());

const subscribeNever = () => () => {};
const useHydrated = () => useSyncExternalStore(subscribeNever, () => true, () => false);

/** Share, add or edit a resource. A new one survives a reload or a wrong click: its draft lives in this tab only. */
export function ResourceForm(props: ResourceFormProps) {
  // The server can't know about the draft, so a form that has one starts again once the page is interactive.
  const ready = useHydrated() && props.draftKey !== undefined;
  const [round, setRound] = useState(0);
  const draft = ready && props.draftKey ? readDraft(props.draftKey) : null;
  return (
    <ResourceFields
      key={`${ready ? "draft" : "form"}-${round}`}
      {...props}
      initial={draft ?? props.initial}
      restored={draft !== null}
      onStartOver={() => {
        if (props.draftKey) writeDraft(props.draftKey, null);
        setRound((current) => current + 1);
      }}
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------------------------

type Option<T extends string> = { value: T; label: string; icon: React.ReactNode; hint?: string; on?: string };

/** Single choice shown as chips: native radio buttons, so arrow keys and form data just work. */
function Choices<T extends string>({ id, legend, name, options, value, onChange, disabled, error, help }: {
  id: string;
  legend: string;
  name: string;
  options: readonly Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
  disabled: boolean;
  error?: string;
  help?: string;
}) {
  return (
    <fieldset
      role="radiogroup"
      aria-invalid={!!error || undefined}
      aria-describedby={[help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(" ") || undefined}
    >
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                "relative inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full py-1.5 pr-4 pl-3 text-sm font-medium ring-1 transition-colors select-none",
                "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/60",
                checked ? (option.on ?? "bg-foreground text-background ring-foreground") : "bg-card text-foreground ring-foreground/15 hover:bg-muted",
                error && !checked && "ring-destructive/50",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(option.value)}
                className="absolute size-px opacity-0"
              />
              {option.icon}
              {option.label}
            </label>
          );
        })}
      </div>
      {help && <p id={`${id}-help`} className="mt-2 text-xs text-muted-foreground">{help}</p>}
      <FieldError id={`${id}-error`} className="mt-2">{error}</FieldError>
    </fieldset>
  );
}

const FORMATS = [
  { value: "link", label: "A link", text: "A page, video, or tool on another site", Icon: Link2 },
  { value: "page", label: "Something you wrote", text: "A guide or template for other members", Icon: PenLine },
] as const;

function FormatChoice({ value, onChange, disabled }: { value: ResourceFormat; onChange: (value: ResourceFormat) => void; disabled: boolean }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">What are you sharing?</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {FORMATS.map(({ value: format, label, text, Icon }) => {
          const checked = format === value;
          return (
            <label
              key={format}
              className={cn(
                "relative flex cursor-pointer items-start gap-3 rounded-xl p-4 ring-1 transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/60",
                checked ? "bg-primary/6 ring-2 ring-primary/60" : "bg-card ring-foreground/15 hover:bg-muted/60",
              )}
            >
              <input type="radio" name="format" value={format} checked={checked} disabled={disabled} onChange={() => onChange(format)} className="absolute size-px opacity-0" />
              <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", checked ? "text-primary" : "text-muted-foreground")} />
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{text}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Counter({ value, max }: { value: number; max: number }) {
  return (
    <span className={cn("shrink-0 text-xs tabular-nums", value > max * 0.9 ? "font-semibold text-sun-ink" : "text-muted-foreground")}>
      {value}/{max}
      <span className="sr-only"> characters</span>
    </span>
  );
}

function DuplicateNote({ duplicate, staff }: { duplicate: DuplicateLink; staff: boolean }) {
  return (
    <span>
      {duplicate.message}{" "}
      {duplicate.existing && (
        <Link
          href={staff ? `/admin/resources/${duplicate.existing.id}` : `/resources/${duplicate.existing.id}`}
          className="font-semibold underline underline-offset-4"
        >
          Open “{duplicate.existing.title}”
        </Link>
      )}
    </span>
  );
}

type LinkCheck = { url: string } & ({ status: "checking" } | { status: "new"; host: string } | { status: "duplicate"; duplicate: DuplicateLink } | { status: "error"; message: string });

/** The link field asks the library about the address as soon as it's pasted, before anyone writes about it. */
function LinkField({ value, onChange, exceptId, disabled, error, duplicate, staff }: {
  value: string;
  onChange: (value: string) => void;
  exceptId?: string;
  disabled: boolean;
  error?: string;
  duplicate?: DuplicateLink;
  staff: boolean;
}) {
  const id = useId();
  const [check, setCheck] = useState<LinkCheck | null>(null);
  const url = value.trim();
  const latest = useRef("");
  const current = check?.url === url ? check : null;

  async function lookUp(typed: string) {
    const next = typed.trim();
    if (!next || latest.current === next) return;
    latest.current = next;
    if (!cleanUrl(next)) {
      setCheck({ url: next, status: "error", message: "Paste the full address, starting with https://." });
      return;
    }
    setCheck({ url: next, status: "checking" });
    const result = await checkLinkAction({ url: next, ...(exceptId ? { exceptId } : {}) }).catch(() => null);
    if (latest.current !== next) return;
    if (!result) setCheck(null);
    else if (!result.ok) setCheck({ url: next, status: "error", message: result.error });
    else if (result.data.duplicate) setCheck({ url: next, status: "duplicate", duplicate: result.data.duplicate });
    else setCheck({ url: next, status: "new", host: result.data.host });
  }

  // What the check says about the link as it is now wins over an older answer from the form.
  const problem: React.ReactNode =
    current?.status === "duplicate" ? <DuplicateNote duplicate={current.duplicate} staff={staff} />
    : current?.status === "error" ? current.message
    : current?.status === "new" || current?.status === "checking" ? null
    : duplicate ? <DuplicateNote duplicate={duplicate} staff={staff} />
    : error;

  return (
    <Field>
      <FieldLabel htmlFor={id} className="font-semibold">Link</FieldLabel>
      <Input
        id={id}
        name="url"
        type="url"
        inputMode="url"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={(event) => {
          // Someone who goes straight to the button gets the answer from the form itself.
          if (event.relatedTarget instanceof HTMLButtonElement && event.relatedTarget.type === "submit") return;
          void lookUp(event.target.value);
        }}
        onPaste={(event) => {
          const input = event.currentTarget;
          setTimeout(() => void lookUp(input.value), 0);
        }}
        maxLength={L.url}
        disabled={disabled}
        placeholder="https://"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={!!problem || undefined}
        aria-describedby={`${id}-help ${id}-status`}
        className="h-11 bg-card text-base md:text-sm"
      />
      <FieldDescription id={`${id}-help`} className="text-xs">Paste the exact page, not the site&apos;s home page.</FieldDescription>
      {/* Always one line high, so the answer doesn't push the form down while someone clicks. */}
      <div id={`${id}-status`} aria-live="polite" className="min-h-5 text-sm">
        {problem ? (
          <p className="flex items-start gap-2 text-destructive">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{problem}</span>
          </p>
        ) : current?.status === "checking" ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Spinner aria-hidden className="size-4" />
            Checking whether it&apos;s already in the library…
          </p>
        ) : current?.status === "new" ? (
          <p className="flex items-center gap-2 text-leaf-ink">
            <CircleCheck aria-hidden className="size-4 shrink-0" />
            <span><span className="font-semibold">{current.host}</span> · not in the library yet</span>
          </p>
        ) : null}
      </div>
    </Field>
  );
}

// ---------------------------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------------------------

const ACTIONS = { share: shareResourceAction, edit: updateResourceAction, staff: saveClubResourceAction } as const;

const isPageKind = (kind: ResourceKind | null) => kind !== null && (PAGE_KINDS as readonly string[]).includes(kind);

function ResourceFields({ mode, id, version, initial, needsApproval, cancelHref, draftKey, restored, onStartOver }: ResourceFormProps & { restored: boolean; onStartOver: () => void }) {
  const fieldId = useId();
  const router = useRouter();
  const start = { ...EMPTY, ...initial };
  const [values, setValues] = useState<ResourceFormValues>(start);
  // The version these values started from. It stays with them when the page refreshes underneath the form: old text
  // sent with a new version would overwrite someone else's change.
  const [openedVersion, setOpenedVersion] = useState(version);
  const [pageVersion, setPageVersion] = useState(version);
  const [dirty, setDirty] = useState(false);
  const { state, pending, formProps } = useActionForm<ResourceFormState>(ACTIONS[mode], null, { guard: false });
  // A member's draft survives in this tab, so only staff would lose something.
  useUnsavedChanges(dirty && !draftKey);
  const handled = useRef<ResourceFormState>(null);
  const editing = id !== undefined;
  const staff = mode === "staff";

  function update(patch: Partial<ResourceFormValues>) {
    const next = { ...values, ...patch };
    // A guide or template written here can't be a video or a website.
    if (patch.format === "page" && !isPageKind(next.kind)) next.kind = null;
    setValues(next);
    setDirty(true);
    if (draftKey) writeDraft(draftKey, isBlank(next) ? null : next);
  }

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (draftKey) writeDraft(draftKey, null);
    toast.success(state.message ?? "Saved.");
    if (!staff) router.push(`/resources/${state.data.id}`);
    else if (state.data.created) router.push(`/admin/resources/${state.data.id}`);
  }, [state, router, draftKey, staff]);

  // Start at the first problem, also when it's a group of choices (`useActionForm` only knows single fields).
  const form = formProps.ref;
  useEffect(() => {
    if (!state || state.ok) return;
    const invalid = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (invalid?.matches("fieldset") ? invalid.querySelector("input") : invalid)?.focus();
  }, [state, form]);

  // Saved, with nothing typed since: leaving the page is fine again, and the next edit builds on this one.
  const [savedState, setSavedState] = useState<ResourceFormState>(null);
  if (state?.ok && state !== savedState) {
    setSavedState(state);
    setDirty(false);
    setOpenedVersion(state.data.version);
  } else if (version !== pageVersion) {
    // The page refreshed with someone else's change: show it, unless that would throw away what was typed here.
    setPageVersion(version);
    if (!dirty && version !== openedVersion) {
      setOpenedVersion(version);
      setValues(start);
    }
  }
  const outdated = editing && dirty && !pending && pageVersion !== openedVersion;

  const error = (field: string) => getFieldError(state, field);
  const fieldErrors = ["format", "kind", "topic", "title", "description", "audience", "url", "body"].some((field) => error(field));
  const page = values.format === "page";
  const kinds = page ? PAGE_KINDS : RESOURCE_KINDS;
  const sends = needsApproval && !(staff && editing);
  const submit = editing ? (sends ? "Save and send for approval" : "Save changes") : sends ? "Send for approval" : "Add to the library";
  const SubmitIcon = sends ? Send : Save;

  return (
    <form {...formProps} noValidate className="grid gap-7">
      {id && (
        <>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="version" value={openedVersion ?? ""} />
        </>
      )}
      {restored && (
        <p role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg bg-muted px-3.5 py-2.5 text-sm">
          We kept what you wrote earlier in this tab.
          <Button type="button" variant="link" size="sm" className="h-8 px-0" onClick={onStartOver}>Start over</Button>
        </p>
      )}
      {outdated && <FormMessage result={{ ok: false, error: EDIT_CONFLICT }} />}

      {editing ? <input type="hidden" name="format" value={values.format} /> : <FormatChoice value={values.format} onChange={(format) => update({ format })} disabled={pending} />}

      {!page && (
        <LinkField
          value={values.url}
          onChange={(url) => update({ url })}
          exceptId={id}
          disabled={pending}
          error={error("url")}
          duplicate={state && !state.ok ? state.duplicate : undefined}
          staff={staff}
        />
      )}

      <Field>
        <div className="flex items-baseline justify-between gap-3">
          <FieldLabel htmlFor={`${fieldId}-title`} className="font-semibold">Title</FieldLabel>
          <Counter value={values.title.length} max={L.title} />
        </div>
        <Input
          id={`${fieldId}-title`}
          name="title"
          value={values.title}
          onChange={(event) => update({ title: event.target.value })}
          maxLength={L.title}
          disabled={pending}
          autoComplete="off"
          placeholder={page ? "e.g. Interview questions for a community story" : "e.g. How a city budget works"}
          aria-invalid={!!error("title") || undefined}
          aria-describedby={error("title") ? `${fieldId}-title-error` : undefined}
          className="h-11 bg-card text-base md:text-sm"
        />
        <FieldError id={`${fieldId}-title-error`}>{error("title")}</FieldError>
      </Field>

      <Choices
        id={`${fieldId}-kind`}
        legend="Type"
        name="kind"
        options={kinds.map((kind) => ({ value: kind as ResourceKind, label: KIND_META[kind].label, icon: <KindIcon kind={kind} /> }))}
        value={values.kind}
        onChange={(kind) => update({ kind })}
        disabled={pending}
        error={error("kind")}
        help={values.kind ? `${KIND_META[values.kind].label}: ${KIND_META[values.kind].hint.toLowerCase()}.` : undefined}
      />

      <Choices
        id={`${fieldId}-topic`}
        legend="Topic"
        name="topic"
        options={RESOURCE_TOPICS.map((topic) => {
          const meta = TOPIC_META[topic];
          const t = tone(meta.tone);
          return { value: topic, label: meta.label, icon: <Emoji name={meta.emoji} size={18} decorative />, on: cn(t.soft, "ring-2", t.ring) };
        })}
        value={values.topic}
        onChange={(topic) => update({ topic })}
        disabled={pending}
        error={error("topic")}
        help={values.topic ? `${TOPIC_META[values.topic].blurb}.` : undefined}
      />

      <Field>
        <div className="flex items-baseline justify-between gap-3">
          <FieldLabel htmlFor={`${fieldId}-description`} className="font-semibold">Why is it useful?</FieldLabel>
          <Counter value={values.description.length} max={L.description} />
        </div>
        <Textarea
          id={`${fieldId}-description`}
          name="description"
          value={values.description}
          onChange={(event) => update({ description: event.target.value })}
          maxLength={L.description}
          rows={3}
          disabled={pending}
          aria-invalid={!!error("description") || undefined}
          aria-describedby={`${fieldId}-description-help${error("description") ? ` ${fieldId}-description-error` : ""}`}
          className="min-h-24 bg-card"
        />
        <FieldDescription id={`${fieldId}-description-help`} className="text-xs">
          One or two sentences in your own words: what it is, and what it helped you with.
        </FieldDescription>
        <FieldError id={`${fieldId}-description-error`}>{error("description")}</FieldError>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${fieldId}-audience`} className="font-semibold">
          Who is it for? <span className="font-normal text-muted-foreground">(optional)</span>
        </FieldLabel>
        <Input
          id={`${fieldId}-audience`}
          name="audience"
          value={values.audience}
          onChange={(event) => update({ audience: event.target.value })}
          maxLength={L.audience}
          disabled={pending}
          autoComplete="off"
          placeholder="e.g. Anyone writing a first speech"
          aria-invalid={!!error("audience") || undefined}
          aria-describedby={error("audience") ? `${fieldId}-audience-error` : undefined}
          className="h-11 bg-card text-base md:text-sm"
        />
        <FieldError id={`${fieldId}-audience-error`}>{error("audience")}</FieldError>
      </Field>

      {page && (
        <div className="grid gap-2">
          <MarkdownEditor
            name="body"
            label={values.kind === "template" ? "Your template" : "Your guide"}
            value={values.body}
            onValueChange={(body) => update({ body })}
            maxLength={L.body}
            rows={14}
            disabled={pending}
            error={error("body")}
            placeholder="Write it here. Use # for headings, | tables | for parts to fill in, and - [ ] for checklists."
            helperText="Write it yourself, or say where an idea comes from. Every member can read it, so leave out personal details."
          />
          {!values.body.trim() && isPageKind(values.kind) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit"
              disabled={pending}
              onClick={() => update({ body: STARTERS[values.kind as keyof typeof STARTERS] })}
            >
              Start from a simple layout
            </Button>
          )}
        </div>
      )}

      {/* Next to the button: a long guide would push it out of sight at the top. */}
      <FormMessage result={state && !state.ok && !fieldErrors ? state : null} />
      <div className="flex flex-col-reverse gap-2 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-end">
        <Button asChild variant="ghost" size="lg">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined} className="px-4">
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <SubmitIcon aria-hidden data-icon="inline-start" />}
          {pending ? "Saving…" : submit}
        </Button>
      </div>
    </form>
  );
}
