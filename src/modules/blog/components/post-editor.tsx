"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { CircleAlert, Clock3, Send, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { CLUB } from "@/config/club";
import { keepForm, type ActionResult } from "@/lib/actions";
import type { Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { savePostAction, staffEditPostAction, type SavePostState, type StaffEditState } from "../actions";
import { BLOG_LIMITS, FLAG_HINTS, type BlogTagId } from "../constants";
import { countWords, effectiveExcerpt, hasEnoughToSubmit, plainText, readingMinutes, tagLabel } from "../service";
import { CoverPicker } from "./cover-picker";
import { PostCard } from "./post-card";
import { TopicPicker } from "./topic-picker";

export type EditorValues = {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  coverEmoji: string;
  tone: Tone;
  tags: BlogTagId[];
};

const savePost = keepForm(savePostAction);
const saveStaffEdit = keepForm(staffEditPostAction);
const INVALID = 'input[aria-invalid="true"], textarea[aria-invalid="true"]';

/** Warn before leaving the page with unsaved changes (reloads, closing the tab). */
function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

/** After a failed save: toast the error and move focus to the first invalid field. */
function useFailureFocus(state: ActionResult<unknown> | null, form: React.RefObject<HTMLFormElement | null>) {
  const handled = useRef<ActionResult<unknown> | null>(null);
  useEffect(() => {
    if (!state || state.ok || handled.current === state) return;
    handled.current = state;
    toast.error(state.error);
    form.current?.querySelector<HTMLElement>(INVALID)?.focus();
  }, [state, form]);
}

function FlagNotice({ flags }: { flags: string[] }) {
  if (flags.length === 0) return null;
  return (
    <div role="status" className="flex items-start gap-3 rounded-xl bg-sun-soft p-4 text-sm text-sun-ink ring-1 ring-sun/40 ring-inset">
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div>
        <p className="font-semibold text-foreground">Heads up — our automatic check noticed something</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {flags.map((flag) => (
            <li key={flag}>{FLAG_HINTS[flag] ?? "Something may need a second look."}</li>
          ))}
        </ul>
        <p className="mt-1.5">Keep personal info out of the blog: no full names, addresses, phone numbers, emails, or schedules. Reviewers see this check too.</p>
      </div>
    </div>
  );
}

/** Title, summary, body, cover, topics and a live card preview — shared by the author and reviewer editors. */
function PostFormFields({
  values,
  onChange,
  state,
  pending,
  authorName,
  flags,
  publishedAt = null,
}: {
  values: EditorValues;
  onChange: (patch: Partial<EditorValues>) => void;
  state: ActionResult<unknown> | null;
  pending: boolean;
  authorName: string;
  flags: string[];
  /** Shown in the card preview for live posts. */
  publishedAt?: Date | null;
}) {
  const id = useId();
  const titleError = getFieldError(state, "title");
  const excerptError = getFieldError(state, "excerpt");
  const words = countWords(values.body);
  const minutes = readingMinutes(values.body);
  const remaining = Math.max(0, BLOG_LIMITS.submitMinChars - plainText(values.body).length);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
      <div className="grid min-w-0 gap-6">
        <FormMessage result={state && !state.ok ? state : null} />
        <FlagNotice flags={flags} />

        <div className="grid gap-2">
          <Label htmlFor={`${id}-title`} className="text-sm font-semibold">
            Title
            <span aria-hidden className="text-coral-ink">
              *
            </span>
          </Label>
          <Input
            id={`${id}-title`}
            name="title"
            value={values.title}
            onChange={(event) => onChange({ title: event.target.value })}
            required
            minLength={BLOG_LIMITS.titleMin}
            maxLength={BLOG_LIMITS.title}
            disabled={pending}
            placeholder="A headline people want to read"
            autoComplete="off"
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? `${id}-title-error` : undefined}
            className="h-12 font-display text-xl font-semibold tracking-tight sm:text-2xl"
          />
          {titleError && (
            <p id={`${id}-title-error`} role="alert" className="text-sm font-medium text-destructive">
              {titleError}
            </p>
          )}
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${id}-excerpt`} className="text-sm font-semibold">
            Summary <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id={`${id}-excerpt`}
            name="excerpt"
            value={values.excerpt}
            onChange={(event) => onChange({ excerpt: event.target.value })}
            rows={2}
            maxLength={BLOG_LIMITS.excerpt}
            disabled={pending}
            placeholder="One or two sentences readers see on the blog."
            aria-invalid={excerptError ? true : undefined}
            aria-describedby={`${id}-excerpt-hint${excerptError ? ` ${id}-excerpt-error` : ""}`}
            className="min-h-16 resize-y"
          />
          <p id={`${id}-excerpt-hint`} className="flex justify-between gap-3 text-xs text-muted-foreground">
            <span>Leave it blank and we&apos;ll use your opening lines.</span>
            <span className="tabular-nums">
              {values.excerpt.length}/{BLOG_LIMITS.excerpt}
            </span>
          </p>
          {excerptError && (
            <p id={`${id}-excerpt-error`} role="alert" className="text-sm font-medium text-destructive">
              {excerptError}
            </p>
          )}
        </div>

        <MarkdownEditor
          name="body"
          label="Your post"
          value={values.body}
          onValueChange={(body) => onChange({ body })}
          maxLength={BLOG_LIMITS.body}
          rows={16}
          disabled={pending}
          error={getFieldError(state, "body")}
          placeholder="Start with a moment, a question, or a surprising fact…"
          helperText={
            <>
              Write in your own words and credit your sources. Keep it kind and private: first names only, and no addresses, phone
              numbers, emails, photos, or schedules. The public blog shows your display name, never your username.
            </>
          }
        />
      </div>

      <aside className="grid min-w-0 gap-5 lg:sticky lg:top-20" aria-label="Cover, topics and preview">
        <section aria-labelledby={`${id}-look`} className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
          <h2 id={`${id}-look`} className="mb-4 font-display text-lg font-semibold tracking-tight">
            Cover
          </h2>
          <CoverPicker
            emoji={values.coverEmoji}
            tone={values.tone}
            onChange={(patch) => onChange(patch)}
            disabled={pending}
          />
        </section>

        <section aria-label="Topics" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
          <TopicPicker value={values.tags} onChange={(tags) => onChange({ tags })} disabled={pending} error={getFieldError(state, "tags")} />
        </section>

        <section aria-labelledby={`${id}-preview`} className="grid gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id={`${id}-preview`} className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              Card preview
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {words.toLocaleString("en-US")} {words === 1 ? "word" : "words"} · {minutes} min read
            </p>
          </div>
          <PostCard
            href={null}
            post={{
              slug: "",
              title: values.title.trim() || "Your title appears here",
              excerpt: effectiveExcerpt(values.excerpt, values.body),
              coverEmoji: values.coverEmoji,
              tone: values.tone,
              tags: values.tags.map(tagLabel),
              authorName,
              publishedAt,
              readingMinutes: minutes,
            }}
          />
          {remaining > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Sparkles aria-hidden className="mt-px size-3.5 shrink-0" />
              Write about {remaining} more {remaining === 1 ? "character" : "characters"} before you can submit it for review.
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}

/** A sticky bottom bar for the save status and the main buttons. */
function ActionBar({ status, children }: { status: React.ReactNode; children: React.ReactNode }) {
  return (
    <div data-action-bar className="sticky bottom-0 z-20 -mx-4 mt-8 border-t border-border/80 bg-background/90 px-4 py-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/75 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="flex min-h-5 items-center gap-1.5 text-sm text-muted-foreground">
          {status}
        </p>
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      </div>
    </div>
  );
}

function useEditorState(initial: EditorValues, saved: boolean) {
  const [values, setValues] = useState(initial);
  // Every edit bumps `version`; a successful save records the version it sent.
  const [version, setVersion] = useState(0);
  const [sentVersion, setSentVersion] = useState(0);
  const dirty = version !== (saved ? sentVersion : 0);
  useLeaveWarning(dirty);
  const onChange = (patch: Partial<EditorValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setVersion((current) => current + 1);
  };
  const markSent = () => setSentVersion(version);
  return { values, onChange, dirty, markSent };
}

/** Toast the success message of each new successful result once. */
function useSuccessToast(state: ActionResult<unknown> | null) {
  const handled = useRef<ActionResult<unknown> | null>(null);
  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (state.message) toast.success(state.message);
  }, [state]);
}

/**
 * The writer's editor (Blog Studio): "Save draft" (Ctrl+S) and "Submit for review" (with a short
 * checklist). New posts carry their id from the start, so saving twice never creates two drafts.
 */
export function AuthorPostEditor({
  initial,
  isNew = false,
  authorName,
  flags: savedFlags = [],
  resubmitting = false,
}: {
  initial: EditorValues;
  isNew?: boolean;
  authorName: string;
  flags?: string[];
  /** The post came back with changes requested. */
  resubmitting?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState<SavePostState, FormData>(savePost, null);
  const { values, onChange, dirty, markSent } = useEditorState(initial, !!state?.ok);
  const [confirming, setConfirming] = useState(false);
  useFailureFocus(state, formRef);
  useSuccessToast(state);

  const flags = state?.ok ? state.data.flags : savedFlags;

  function dispatch(intent: "save" | "submit") {
    const form = formRef.current;
    if (!form || pending) return;
    const data = new FormData(form);
    data.set("intent", intent);
    markSent();
    startTransition(() => formAction(data));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    dispatch("save");
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "s") {
      event.preventDefault();
      dispatch("save");
    }
  }

  function startSubmit() {
    if (!hasEnoughToSubmit(values.body)) {
      toast.error(`Write a little more before you submit — at least ${BLOG_LIMITS.submitMinChars} characters.`);
      formRef.current?.querySelector<HTMLTextAreaElement>('textarea[name="body"]')?.focus();
      return;
    }
    if (values.title.trim().length < BLOG_LIMITS.titleMin) {
      toast.error("Give your post a title first.");
      formRef.current?.querySelector<HTMLInputElement>('input[name="title"]')?.focus();
      return;
    }
    setConfirming(true);
  }

  const status = pending ? (
    <>
      <Spinner aria-hidden className="size-3.5" />
      Saving…
    </>
  ) : dirty ? (
    <>
      <span aria-hidden className="size-2 rounded-full bg-sun" />
      Unsaved changes
    </>
  ) : isNew && !state?.ok ? (
    <>
      Not saved yet<span className="hidden sm:inline"> · Ctrl+S saves a draft</span>
    </>
  ) : (
    <>
      <span aria-hidden className="size-2 rounded-full bg-leaf" />
      All changes saved
    </>
  );

  return (
    <form ref={formRef} action={formAction} onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
      <input type="hidden" name="id" value={values.id} />
      {isNew && <input type="hidden" name="isNew" value="1" />}
      <PostFormFields values={values} onChange={onChange} state={state} pending={pending} authorName={authorName} flags={flags} />
      <ActionBar status={status}>
        <Button type="submit" name="intent" value="save" variant="outline" size="lg" disabled={pending}>
          Save draft
        </Button>
        <Button type="button" size="lg" disabled={pending} onClick={startSubmit}>
          <Send aria-hidden data-icon="inline-start" />
          {resubmitting ? "Resubmit for review" : "Submit for review"}
        </Button>
      </ActionBar>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-muted/70">
              <Emoji name="newspaper" size={40} decorative />
            </AlertDialogMedia>
            <AlertDialogTitle className="font-display text-xl font-semibold">Send it to the reviewers?</AlertDialogTitle>
            <AlertDialogDescription>
              A student leader or {CLUB.advisor.name} will read it before it appears on the public blog. While it&apos;s in review you
              can&apos;t edit it, but you can withdraw it anytime.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="grid gap-2 rounded-xl bg-muted/50 p-4 text-sm">
            {[
              "No personal info — no full names, addresses, phone numbers, emails, or schedules.",
              "It's my own writing, and I credited anyone I quoted.",
              "It's kind and respectful to everyone.",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-leaf-ink" />
                {line}
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <Button
              type="button"
              onClick={() => {
                setConfirming(false);
                dispatch("submit");
              }}
            >
              <Send aria-hidden data-icon="inline-start" />
              Send for review
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

/** Reviewers editing a live post. Flagged edits need the "I checked it" box. */
export function StaffPostEditor({
  initial,
  authorName,
  flags: savedFlags = [],
  publishedAt = null,
  cancelHref,
}: {
  initial: EditorValues;
  authorName: string;
  flags?: string[];
  publishedAt?: Date | null;
  cancelHref: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState<StaffEditState, FormData>(saveStaffEdit, null);
  const { values, onChange, dirty, markSent } = useEditorState(initial, !!state?.ok);
  useFailureFocus(state, formRef);
  const ackError = getFieldError(state, "acknowledgeFlags");
  const showAck = !!ackError || savedFlags.length > 0;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!formRef.current || pending) return;
    const data = new FormData(formRef.current);
    markSent();
    startTransition(() => formAction(data));
  }

  return (
    <form ref={formRef} action={formAction} onSubmit={onSubmit} noValidate>
      <input type="hidden" name="id" value={values.id} />
      <PostFormFields
        values={values}
        onChange={onChange}
        state={state}
        pending={pending}
        authorName={authorName}
        flags={savedFlags}
        publishedAt={publishedAt}
      />
      <ActionBar
        status={
          pending ? (
            <>
              <Spinner aria-hidden className="size-3.5" />
              Saving…
            </>
          ) : dirty ? (
            <>
              <Clock3 aria-hidden className="size-3.5" />
              Changes go live as soon as you save.
            </>
          ) : (
            "Editing the live post."
          )
        }
      >
        {showAck && (
          <label
            className={cn(
              "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm",
              ackError ? "bg-destructive/8 text-destructive" : "text-muted-foreground",
            )}
          >
            <input type="checkbox" name="acknowledgeFlags" className="size-4 accent-[var(--primary)]" aria-invalid={ackError ? true : undefined} />
            {ackError ? <CircleAlert aria-hidden className="size-4" /> : null}I checked the flagged text — it&apos;s OK to publish
          </label>
        )}
        <Button asChild variant="ghost" size="lg">
          <Link href={cancelHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          Save changes
        </Button>
      </ActionBar>
    </form>
  );
}
