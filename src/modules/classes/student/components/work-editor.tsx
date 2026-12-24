"use client";

import { useDeferredValue, useId, useRef, useState, useTransition, type ClipboardEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { CircleAlert, CirclePause, CloudCheck, CloudOff, History, Link2, Scissors, Send } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Section } from "@/components/shared/section";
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
import { isOutdatedPage } from "@/lib/actions";
import { formatDay } from "@/lib/dates";
import { countWords, plural } from "@/lib/text";
import { clubDayKey, formatClub } from "@/lib/time";
import { ASSIGNMENT_KIND_META, CLASS_LIMITS, type AssignmentKind } from "../../constants";
import { isPastDue } from "../../service";
import { turnInWorkAction } from "../actions";
import type { TurnedIn } from "../mutations";
import type { MyWork } from "../queries";
import { assignmentHref, readWorkLink } from "../service";
import { Notice } from "./bits";
import { KEEP_HOURS } from "./device-copy";
import type { DraftSnapshot } from "./draft-saver";
import { sessionEnded, useDraft } from "./use-draft";
import { VersionsDialog, VersionsNotice } from "./work-versions";

const PLACEHOLDERS: Record<AssignmentKind, string> = {
  writing: "Start writing here…",
  speech: "Write your speech or outline here, or link to it below…",
  reading: "Write your notes or answers here…",
  project: "Describe your project here, or link to it below…",
  reflection: "What went well? What would you do differently next time?",
};

const UNREACHABLE = "Couldn't reach the site, so nothing was turned in. Your text is safe. Please try again.";
const SIGNED_OUT = "You're signed out, so nothing was turned in. Your text is safe. Sign in again, then turn it in.";
const SITE_UPDATED = "The site was updated while this page was open, so nothing was turned in. Your text is safe. Reload the page, then turn it in.";
const OUT_OF_DATE = "Nothing was turned in: your work was changed in another tab or on another device. The newest text is in the editor now. Check it, then turn it in.";

function savedLabel(savedAt: string, today: string): string {
  return `Saved ${clubDayKey(savedAt) === today ? "at" : formatClub(savedAt, "MMM d,")} ${formatClub(savedAt, "h:mm a")}`;
}

/** Whether the text is stored: always visible, announced politely. */
function SaveStatus({ draft: { state, savedAt }, today }: { draft: DraftSnapshot; today: string }) {
  return (
    <p role="status" className="flex min-h-8 min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
      {state === "saving" ? (
        <>
          <Spinner aria-hidden className="size-4" />
          Saving…
        </>
      ) : state === "retrying" ? (
        <>
          <CloudOff aria-hidden className="size-4 shrink-0 text-coral-ink" />
          <span>
            <span className="font-medium text-foreground">Couldn&apos;t save. Retrying…</span> Your text is kept on this device.
          </span>
        </>
      ) : state === "stopped" ? (
        <>
          <CircleAlert aria-hidden className="size-4 shrink-0 text-coral-ink" />
          <span className="font-medium text-foreground">Not saved</span>
        </>
      ) : state === "conflict" ? (
        <>
          <CirclePause aria-hidden className="size-4 shrink-0 text-sun-ink" />
          <span className="font-medium text-foreground">Saving is paused</span>
        </>
      ) : state === "unsaved" ? (
        <>
          <span aria-hidden className="mx-1 size-2 rounded-full bg-sun" />
          Unsaved changes
        </>
      ) : savedAt ? (
        <>
          <CloudCheck aria-hidden className="size-4 text-leaf-ink" />
          {savedLabel(savedAt, today)}
        </>
      ) : (
        "Saves by itself while you write"
      )}
    </p>
  );
}

/** Saving was refused, so it won't sort itself out: why, and the way forward. */
function SavingStopped({ draft: { error, signedOut }, onRetry, signInHref }: { draft: DraftSnapshot; onRetry: () => void; signInHref: string }) {
  return (
    <Notice
      icon={CircleAlert}
      kind="stop"
      title={signedOut ? "You're signed out" : "Your last changes aren't saved"}
      action={
        signedOut ? (
          <Button asChild size="sm" variant="outline">
            <Link href={signInHref}>Sign in again</Link>
          </Button>
        ) : (
          <Button type="button" size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    >
      {signedOut
        ? `Your text is kept on this device for ${KEEP_HOURS} hours. Once you sign in again, it saves by itself.`
        : `${error} Your text is kept on this device for ${KEEP_HOURS} hours.`}
    </Notice>
  );
}

export type WorkEditorProps = {
  classId: string;
  assignmentId: string;
  userId: string;
  kind: AssignmentKind;
  dueAt: Date | null;
  work: MyWork;
  /** The club's date today ("2027-01-12"), from the server. */
  today: string;
  onTurnedIn: (result: TurnedIn) => void;
  /** Closes the editor of a revision nobody started. */
  onClose?: () => void;
};

/** Where a student writes: autosaved text, an optional link to the work, and **Turn in** with an honest last look. */
export function WorkEditor({ classId, assignmentId, userId, kind, dueAt, work, today, onTurnedIn, onClose }: WorkEditorProps) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const { saver, draft } = useDraft({ classId, assignmentId, userId, server: work });
  const [checkLink, setCheckLink] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<{ late: boolean } | null>(null);
  const [comparing, setComparing] = useState(false);
  const [cutOff, setCutOff] = useState(false);
  const [pending, startTransition] = useTransition();

  const { body, link } = draft.text;
  const words = countWords(useDeferredValue(body));
  const revision = work.keepsLate !== null;
  const linkError = checkLink && readWorkLink(link) === undefined ? "Use a full link that starts with https://" : null;
  const untouched = body === work.body && link === (work.linkUrl ?? "");
  const signInHref = `/login?next=${encodeURIComponent(assignmentHref(classId, assignmentId))}`;

  function focusField(name: "body" | "link") {
    form.current?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();
  }

  /** The last look before turning in: what is missing, and whether it will count as late. */
  function review() {
    if (draft.conflict) return setComparing(true);
    setCheckLink(true);
    if (readWorkLink(link) === undefined) return focusField("link");
    if (!body.trim() && !link.trim()) {
      setError("Add your work first: write something or paste a link.");
      return focusField("body");
    }
    setError(null);
    setConfirming({ late: !revision && isPastDue({ dueAt }) });
  }

  function turnIn() {
    startTransition(async () => {
      // A save that is still running would look like a change from another device.
      await saver.flush();
      const { conflict, signedOut } = saver.getSnapshot();
      if (conflict) {
        setConfirming(null);
        setComparing(true);
        return;
      }
      try {
        if (signedOut) throw new Error("Signed out");
        const result = await turnInWorkAction({ classId, assignmentId, account: userId, ...saver.current() });
        if (!result.ok) {
          setError(result.error);
        } else if (result.data.status === "conflict") {
          saver.meet(result.data.stored);
          if (saver.getSnapshot().conflict) setComparing(true);
          else setError(OUT_OF_DATE);
        } else {
          saver.finish();
          onTurnedIn(result.data);
        }
      } catch (caught) {
        if (caught && typeof caught === "object" && "digest" in caught) throw caught;
        setError((await sessionEnded()) ? SIGNED_OUT : isOutdatedPage(caught) ? SITE_UPDATED : UNREACHABLE);
      }
      setConfirming(null);
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "s") {
      event.preventDefault();
      void saver.flush();
    }
  }

  /** Browsers cut off what doesn't fit without saying so. */
  function onPaste(event: ClipboardEvent<HTMLFormElement>) {
    const field = event.target;
    if (!(field instanceof HTMLTextAreaElement)) return;
    const pasted = event.clipboardData.getData("text/plain").replaceAll("\r\n", "\n");
    setCutOff(field.value.length - (field.selectionEnd - field.selectionStart) + pasted.length > CLASS_LIMITS.submission);
  }

  return (
    <Section
      id="your-work"
      title={revision ? "Your revision" : "Your work"}
      actions={<SaveStatus draft={draft} today={today} />}
    >
      <form
        ref={form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          review();
        }}
        onBlur={() => void saver.flush()}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        className="grid gap-5"
      >
        {draft.restored && (
          <Notice
            icon={History}
            kind="info"
            title="We brought back text that hadn't been saved"
            action={
              <Button type="button" size="sm" variant="outline" onClick={saver.dismissRestored}>
                Got it
              </Button>
            }
          >
            It was still on this device from last time.
          </Notice>
        )}
        <div aria-live="polite" className="contents">
          {draft.failing === "refused" && <SavingStopped draft={draft} onRetry={() => void saver.flush()} signInHref={signInHref} />}
          {draft.conflict && <VersionsNotice draft={draft} onCompare={() => setComparing(true)} onDismiss={saver.dismissAside} />}
        </div>
        <MarkdownEditor
          name="body"
          aria-label={revision ? "Your revision" : "Your work"}
          value={body}
          onValueChange={(next) => saver.edit({ body: next })}
          maxLength={CLASS_LIMITS.submission}
          rows={14}
          disabled={pending}
          placeholder={PLACEHOLDERS[kind]}
          helperText={
            revision
              ? "Your score stays as it is while you revise. Your teacher sees the new version when you turn it in again."
              : "Only you can see this until you turn it in. Leave out personal details like your address or phone number."
          }
        />

        <div aria-live="polite" className="contents">
          {cutOff && body.length >= CLASS_LIMITS.submission && (
            <Notice icon={Scissors} kind="warning" title="The end of your text was cut off">
              Up to {CLASS_LIMITS.submission.toLocaleString("en-US")} characters fit here. Put the whole piece in a school document and link to it below.
            </Notice>
          )}
          {!draft.conflict && <VersionsNotice draft={draft} onCompare={() => setComparing(true)} onDismiss={saver.dismissAside} />}
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${id}-link`} className="text-sm font-semibold">
            Link to your work <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <div className="relative">
            <Link2 aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={`${id}-link`}
              name="link"
              type="url"
              inputMode="url"
              value={link}
              onChange={(event) => saver.edit({ link: event.target.value })}
              onBlur={() => setCheckLink(true)}
              maxLength={CLASS_LIMITS.url}
              disabled={pending}
              placeholder="https://"
              autoComplete="off"
              aria-invalid={linkError ? true : undefined}
              aria-describedby={`${id}-link-hint${linkError ? ` ${id}-link-error` : ""}`}
              className="h-10 bg-card pl-9"
            />
          </div>
          {linkError && (
            <p id={`${id}-link-error`} role="alert" className="text-sm font-medium text-destructive">
              {linkError}
            </p>
          )}
          <p id={`${id}-link-hint`} className="text-xs text-muted-foreground">
            A school document, slides, or a recording. Make sure your teacher can open it.
          </p>
        </div>

        {error && <FormMessage result={{ ok: false, error }} />}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-border/80 pt-5">
          <Button type="submit" size="lg" className="h-11 px-5 max-sm:w-full" disabled={pending}>
            <Send aria-hidden data-icon="inline-start" />
            {revision ? "Turn in again" : "Turn in"}
          </Button>
          {onClose && untouched && (
            <Button type="button" size="lg" variant="ghost" onClick={onClose} disabled={pending}>
              Not now
            </Button>
          )}
          {words > 0 && <p className="text-sm text-muted-foreground tabular-nums sm:ml-auto">{plural(words, "word")}</p>}
        </div>

        <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && !pending && setConfirming(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia className="bg-muted/70">
                <Emoji name={ASSIGNMENT_KIND_META[kind].emoji} size={40} decorative />
              </AlertDialogMedia>
              <AlertDialogTitle className="font-display text-xl font-semibold">
                {revision ? "Turn in your revision?" : confirming?.late ? "Turn it in late?" : "Turn in your work?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {confirming?.late && dueAt && `It was due ${formatDay(dueAt)} at ${formatClub(dueAt, "h:mm a")}, so it will be marked late. `}
                {revision
                  ? "Your teacher reads this version next. You'll see your score and feedback again when they return it."
                  : "Your teacher will know it's ready. You can take it back until they return it."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Keep working</AlertDialogCancel>
              <Button type="button" onClick={turnIn} disabled={pending} aria-busy={pending || undefined}>
                {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Send aria-hidden data-icon="inline-start" />}
                {pending ? "Turning in…" : confirming?.late ? "Turn in late" : "Turn in"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <VersionsDialog open={comparing} onOpenChange={setComparing} draft={draft} saver={saver} onClosed={() => focusField("body")} />
      </form>
    </Section>
  );
}
