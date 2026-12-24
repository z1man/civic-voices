"use client";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Rocket, Save } from "lucide-react";
import { FormMessage } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { UnsavedGuard } from "@/components/shared/unsaved-guard";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import type { ActionResult } from "@/lib/actions";
import { plural } from "@/lib/text";
import { saveAnnouncementAction, type SaveAnswer } from "../../actions";
import { ANNOUNCEMENT_LIMITS as L, CONFLICT, DEFAULT_EXPIRY_TIME, DEFAULT_PUBLISH_TIME, type AnnouncementAudience } from "../../constants";
import { clubInstant, momentLabel, publishPlan, safeLink, summaryOf, type Reach } from "../../service";
import { announcementInputSchema, type AnnouncementInput } from "../../validation";
import { isMembersOnlyPath } from "../announcement-body";
import { ConfirmPublish } from "../confirm-publish";
import { PublishPlan } from "../publish-plan";
import { AudiencePicker, CategoryPicker, EditorCard, FieldProblem, SwitchRow, TimingPicker, type Timing } from "./fields";
import { LivePreview, type PreviewValues } from "./live-preview";

export type EditorValues = PreviewValues & {
  timing: Timing;
  /** Club dates (YYYY-MM-DD) and wall-clock times (HH:mm). */
  publishDate: string;
  publishTime: string;
  expires: boolean;
  expiresDate: string;
  expiresTime: string;
};

export type AnnouncementEditorProps = {
  /** New posts get their id up front (it is in the address), so saving twice never creates two of them. */
  id: string;
  version: number;
  initial: EditorValues;
  /** Where the post is now; new posts are drafts. */
  phase: "draft" | "scheduled" | "live" | "expired";
  canPublishPublic: boolean;
  /** Who a notification would reach, per audience. */
  reach: Record<AnnouncementAudience, Reach>;
  notifiedAt: Date | null;
  /** Live posts keep their date. */
  publishedAt: Date | null;
  /** How many people have confirmed the text as it is. */
  confirmed: number;
  /** Today's club date, the earliest day the date pickers offer. */
  today: string;
  now: Date;
  cancelHref: string;
};

type Intent = AnnouncementInput["intent"];
type Problems = Record<string, string | undefined>;

const INVALID = '[aria-invalid="true"]';

function problemsOf(result: ActionResult<unknown> | null): Problems {
  if (!result || result.ok) return {};
  return Object.fromEntries(Object.entries(result.fieldErrors ?? {}).map(([field, messages]) => [field, messages?.[0]]));
}

const sameValues = (a: EditorValues, b: EditorValues) => (Object.keys(a) as (keyof EditorValues)[]).every((key) => a[key] === b[key]);

/**
 * Write, schedule and change an announcement. The right column follows the form: what publishing will do, and
 * how readers will see it. Anything that puts words in front of people goes through a confirmation that repeats
 * the plan.
 */
export function AnnouncementEditor({
  id: postId,
  version: initialVersion,
  initial,
  phase: currentPhase,
  canPublishPublic,
  reach,
  notifiedAt: currentNotifiedAt,
  publishedAt: currentPublishedAt,
  confirmed,
  today,
  now,
  cancelHref,
}: AnnouncementEditorProps) {
  const id = useId();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const failure = useRef<HTMLDivElement>(null);
  // Publishing refreshes this page on the way to the next one; keep showing what the person decided on.
  const [{ phase, notifiedAt, publishedAt }] = useState({ phase: currentPhase, notifiedAt: currentNotifiedAt, publishedAt: currentPublishedAt });
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [version, setVersion] = useState(initialVersion);
  const [problems, setProblems] = useState<Problems>({});
  const [confirming, setConfirming] = useState<Intent | null>(null);
  // The confirmations this person knows about. At 0 there is no choice on screen, and a save says so.
  const [known, setKnown] = useState(confirmed);
  const [confirmAgain, setConfirmAgain] = useState(false);
  // People who confirmed the old text during this edit. The save waits until the person has chosen.
  const [meanwhile, setMeanwhile] = useState<number | null>(null);
  const { pending: saving, result, run } = useServerAction<SaveAnswer>();
  // Stays true until the next page is on screen, so nothing can be sent twice on the way out.
  const [leaving, startLeaving] = useTransition();
  const pending = saving || leaving;
  const live = phase === "live" || phase === "expired";
  const canAskAgain = values.needsAck && known > 0;
  const askingAgain = canAskAgain && confirmAgain;
  const dirty = askingAgain || !sameValues(values, saved);

  // After a failed check or save, take the person to the first field that needs attention, or to the message on
  // top. (No toasts here: they would cover the buttons.)
  useEffect(() => {
    if (Object.values(problems).some(Boolean)) form.current?.querySelector<HTMLElement>(INVALID)?.focus();
    else failure.current?.focus();
  }, [problems]);

  const set = (patch: Partial<EditorValues>) => setValues((current) => ({ ...current, ...patch }));

  const publishAt = values.timing === "later" ? (clubInstant(values.publishDate, values.publishTime) ?? "unset") : null;
  const expiresAt = values.expires ? (clubInstant(values.expiresDate, values.expiresTime) ?? "unset") : null;
  const plan = publishPlan(
    {
      audience: values.audience,
      live,
      ended: phase === "expired",
      publishAt,
      expiresAt,
      pinned: values.pinned,
      needsAck: values.needsAck,
      confirmed: known,
      confirmAgain: askingAgain,
      reach: reach[values.audience],
      notifiedAt,
    },
    now,
  );
  const link = values.linkUrl ? safeLink(values.linkUrl) : null;
  const goIntent: Intent = live ? "save" : values.timing === "later" ? "schedule" : "publish";

  function toInput(intent: Intent, again = canAskAgain ? confirmAgain : undefined): AnnouncementInput {
    const { timing, ...fields } = values;
    return { id: postId, version, intent, ...fields, confirmAgain: again, ...(timing === "now" ? { publishDate: "", publishTime: "" } : {}) };
  }

  function check(intent: Intent): boolean {
    const parsed = announcementInputSchema.safeParse(toInput(intent));
    const found: Problems = {};
    if (!parsed.success) for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message;
    setProblems(found);
    return parsed.success;
  }

  function save(intent: Intent, again?: boolean) {
    if (pending) return;
    const sent = values;
    // A saved draft stays open: the address already carries its id, and typing is never interrupted.
    const stays = intent === "draft" && phase === "draft";
    run(() => saveAnnouncementAction(toInput(intent, again)), {
      toastSuccess: !stays,
      toastError: false,
      onSuccess: (data) => {
        if ("confirmedMeanwhile" in data) {
          setConfirming(null);
          setMeanwhile(data.confirmedMeanwhile);
          return;
        }
        setSaved(sent);
        setVersion(data.version);
        setConfirmAgain(false);
        if (!stays) startLeaving(() => router.push(`/admin/announcements/${postId}`));
      },
      onError: () => setConfirming(null),
    });
  }

  // Server-side problems (flagged words, a date that just passed) land on their fields too.
  const [handled, setHandled] = useState<typeof result>(null);
  if (result !== handled) {
    setHandled(result);
    setProblems(problemsOf(result));
  }

  /** The answer about people who confirmed meanwhile. It stays on screen as the checkbox next to Save. */
  function decide(again: boolean) {
    setKnown(meanwhile ?? known);
    setMeanwhile(null);
    setConfirmAgain(again);
  }

  /** Ask first when people are about to see something new; plain saves go straight through. */
  function go() {
    if (!check(goIntent)) return;
    const audienceChanged = values.audience !== initial.audience;
    const asksFirst = goIntent === "publish" || (goIntent === "schedule" && phase !== "scheduled") || ((live || phase === "scheduled") && audienceChanged);
    if (asksFirst) setConfirming(goIntent);
    else save(goIntent);
  }

  function saveDraft() {
    if (check("draft")) save("draft");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (live) go();
    else saveDraft();
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "s") {
      event.preventDefault();
      if (live) go();
      else if (phase === "draft") saveDraft();
      else go();
    }
  }

  const describe = (field: string, ...extra: (string | false)[]) =>
    [problems[field] && `${id}-${field}-problem`, ...extra].filter(Boolean).join(" ") || undefined;
  const invalid = (field: string) => (problems[field] ? true : undefined);
  const goLabel = goIntent === "publish" ? "Publish now" : goIntent === "schedule" && phase !== "scheduled" ? "Schedule" : "Save changes";
  const GoIcon = goIntent === "publish" ? Rocket : goIntent === "schedule" ? CalendarClock : Save;
  const conflict = result && !result.ok && !Object.values(problemsOf(result)).some(Boolean) ? result : null;

  return (
    <form ref={form} onSubmit={onSubmit} onKeyDown={onKeyDown} noValidate>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_23rem] xl:items-start">
        <div className="grid min-w-0 gap-6">
          {conflict && (
            <div ref={failure} tabIndex={-1} className="grid gap-2 rounded-lg outline-none">
              <FormMessage result={conflict} />
              {(version > 0 || conflict.error === CONFLICT) && (
                <p className="text-sm text-muted-foreground">
                  Your text is still here.{" "}
                  <Link href={`/admin/announcements/${postId}`} target="_blank" className="font-medium text-primary underline-offset-4 hover:underline">
                    Open the latest version in a new tab
                  </Link>
                </p>
              )}
            </div>
          )}

          <EditorCard id={`${id}-write`} title="What you want to say">
            <div className="grid gap-2">
              <Label htmlFor={`${id}-title`} className="text-sm font-semibold">
                Title
              </Label>
              <Input
                id={`${id}-title`}
                value={values.title}
                onChange={(event) => set({ title: event.target.value })}
                maxLength={L.title}
                required
                placeholder="The news in one line"
                autoComplete="off"
                aria-invalid={invalid("title")}
                aria-describedby={describe("title")}
                className="h-12 font-display text-xl font-semibold tracking-tight md:text-xl"
              />
              <FieldProblem id={`${id}-title-problem`}>{problems.title}</FieldProblem>
            </div>

            <div className="grid gap-2">
              <Label htmlFor={`${id}-summary`} className="text-sm font-semibold">
                Summary <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id={`${id}-summary`}
                value={values.summary}
                onChange={(event) => set({ summary: event.target.value })}
                maxLength={L.summary}
                rows={2}
                placeholder="What people need to know if they read nothing else"
                aria-invalid={invalid("summary")}
                aria-describedby={describe("summary", `${id}-summary-hint`)}
                className="min-h-16 resize-y"
              />
              <p id={`${id}-summary-hint`} className="flex justify-between gap-3 text-xs text-muted-foreground">
                <span>Shown in lists and in the notification. Leave it blank to use your opening lines.</span>
                <span className="shrink-0 tabular-nums">
                  {values.summary.length}/{L.summary}
                </span>
              </p>
              <FieldProblem id={`${id}-summary-problem`}>{problems.summary}</FieldProblem>
            </div>

            <MarkdownEditor
              name="body"
              label="Announcement"
              value={values.body}
              onValueChange={(body) => set({ body })}
              maxLength={L.body}
              rows={12}
              error={problems.body}
              placeholder="Say what's happening, when, where, and what people should do."
              helperText="Use first names only for students, and leave out phone numbers and personal emails. Readers can't reply here."
            />

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className="grid content-start gap-2">
                <Label htmlFor={`${id}-linkUrl`} className="text-sm font-semibold">
                  Button link <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id={`${id}-linkUrl`}
                  value={values.linkUrl}
                  onChange={(event) => set({ linkUrl: event.target.value })}
                  maxLength={L.linkUrl}
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="https://… or /meetings"
                  aria-invalid={invalid("linkUrl")}
                  aria-describedby={describe("linkUrl", `${id}-linkUrl-hint`)}
                  className="h-10"
                />
                <p id={`${id}-linkUrl-hint`} className="text-xs text-muted-foreground">
                  {link && values.audience === "public" && isMembersOnlyPath(link)
                    ? "This page is for members. Families will be asked to sign in."
                    : "Adds a button under the text."}
                </p>
                <FieldProblem id={`${id}-linkUrl-problem`}>{problems.linkUrl}</FieldProblem>
              </div>
              <div className="grid content-start gap-2">
                <Label htmlFor={`${id}-linkLabel`} className="text-sm font-semibold">
                  Button text <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id={`${id}-linkLabel`}
                  value={values.linkLabel}
                  onChange={(event) => set({ linkLabel: event.target.value })}
                  maxLength={L.linkLabel}
                  autoComplete="off"
                  placeholder="e.g. Sign up"
                  aria-invalid={invalid("linkLabel")}
                  aria-describedby={describe("linkLabel")}
                  className="h-10"
                />
                <FieldProblem id={`${id}-linkLabel-problem`}>{problems.linkLabel}</FieldProblem>
              </div>
            </div>

            <CategoryPicker id={id} value={values.category} onChange={(category) => set({ category })} />
          </EditorCard>

          <EditorCard id={`${id}-who`} title="Who can see it">
            <AudiencePicker id={`${id}-audience`} value={values.audience} onChange={(audience) => set({ audience })} canPublishPublic={canPublishPublic} />
          </EditorCard>

          <EditorCard id={`${id}-when`} title="When it's up" description="All times are club time (Pacific).">
            {live ? (
              <p className="text-sm">
                {phase === "live" ? "Live since" : "It went live"}{" "}
                <span className="font-semibold">{publishedAt ? momentLabel(publishedAt, now) : "its publish date"}</span>
                {phase === "expired" && " and has ended. Choose a later end date to bring it back."}
              </p>
            ) : (
              <>
                <TimingPicker
                  id={`${id}-timing`}
                  value={values.timing}
                  onChange={(timing) => set({ timing, publishTime: values.publishTime || DEFAULT_PUBLISH_TIME })}
                />
                {values.timing === "later" && (
                  <DateTimeFields
                    id={`${id}-publish`}
                    labels={["Publish date", "Publish time"]}
                    date={values.publishDate}
                    time={values.publishTime}
                    min={today}
                    onChange={(date, time) => set({ publishDate: date, publishTime: time })}
                    problems={[problems.publishDate, problems.publishTime]}
                  />
                )}
              </>
            )}
            <div className="grid gap-4 border-t border-border/70 pt-5">
              <SwitchRow
                id={`${id}-expires`}
                label="Take it down automatically"
                hint="For deadlines and one-time events, so nobody reads old news."
                checked={values.expires}
                onChange={(expires) => set({ expires, expiresTime: values.expiresTime || DEFAULT_EXPIRY_TIME })}
              />
              {values.expires && (
                <DateTimeFields
                  id={`${id}-expires-at`}
                  labels={["End date", "End time"]}
                  date={values.expiresDate}
                  time={values.expiresTime}
                  min={today}
                  onChange={(date, time) => set({ expiresDate: date, expiresTime: time })}
                  problems={[problems.expiresDate, problems.expiresTime]}
                />
              )}
            </div>
          </EditorCard>

          <EditorCard id={`${id}-extras`} title="Make it stand out">
            <SwitchRow
              id={`${id}-pinned`}
              label="Pin to the top"
              hint="It stays above newer announcements until you unpin it."
              checked={values.pinned}
              onChange={(pinned) => set({ pinned })}
            />
            <SwitchRow
              id={`${id}-needsAck`}
              label="Ask readers to confirm"
              hint="Adds an “I've read this” button. You'll see who hasn't confirmed. Best for safety and rules."
              checked={values.needsAck}
              onChange={(needsAck) => set({ needsAck })}
            />
          </EditorCard>
        </div>

        <aside aria-label="Plan and preview" className="grid min-w-0 gap-6 xl:sticky xl:top-20">
          <section aria-labelledby={`${id}-plan`} className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
            <h2 id={`${id}-plan`} className="mb-4 font-display text-lg font-semibold tracking-tight">
              {live ? "When you save" : goIntent === "schedule" ? "When it goes live" : "When you publish"}
            </h2>
            <PublishPlan lines={plan} audience={values.audience} />
          </section>
          <section aria-labelledby={`${id}-preview`}>
            <h2 id={`${id}-preview`} className="mb-3 font-display text-lg font-semibold tracking-tight">
              Preview
            </h2>
            <LivePreview values={values} date={live && publishedAt ? publishedAt : publishAt instanceof Date ? publishAt : now} now={now} />
          </section>
        </aside>
      </div>

      <div data-action-bar className="sticky bottom-0 z-20 -mx-4 mt-8 border-t border-border/80 bg-background/90 px-4 py-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/75 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
          <p aria-live="polite" className="flex min-h-5 min-w-0 items-center gap-2 text-sm text-muted-foreground">
            {pending ? (
              <>
                <Spinner aria-hidden className="size-3.5" />
                Saving…
              </>
            ) : dirty ? (
              <>
                <span aria-hidden className="size-2 shrink-0 rounded-full bg-sun" />
                Unsaved changes
              </>
            ) : version === 0 ? (
              <span>
                Not saved yet<span className="hidden sm:inline">. Ctrl+S saves a draft.</span>
              </span>
            ) : (
              <>
                <span aria-hidden className="size-2 shrink-0 rounded-full bg-leaf" />
                All changes saved
              </>
            )}
          </p>
          {canAskAgain && (
            <Label
              htmlFor={`${id}-again`}
              className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg bg-sun-soft px-3 py-2 font-normal ring-1 ring-sun/50 sm:ml-auto sm:w-auto"
            >
              <Checkbox
                id={`${id}-again`}
                checked={confirmAgain}
                onCheckedChange={(checked) => setConfirmAgain(checked === true)}
                disabled={pending}
                aria-labelledby={`${id}-again-label`}
                aria-describedby={`${id}-again-hint`}
                className="mt-0.5 bg-card"
              />
              <span className="grid gap-0.5 leading-snug">
                <span id={`${id}-again-label`} className="text-sm font-semibold">
                  Ask everyone to confirm again
                </span>
                <span id={`${id}-again-hint`} className="text-xs text-muted-foreground">
                  For changes that matter. {plural(known, "person has", "people have")} confirmed it so far.
                </span>
              </span>
            </Label>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {live ? (
              <Button asChild variant="ghost" size="lg">
                <Link href={cancelHref}>Cancel</Link>
              </Button>
            ) : (
              <Button type="button" variant="outline" size="lg" disabled={pending} onClick={saveDraft}>
                {phase === "scheduled" ? "Move to drafts" : "Save draft"}
              </Button>
            )}
            <Button type="button" size="lg" disabled={pending} aria-busy={pending || undefined} onClick={go}>
              <GoIcon aria-hidden data-icon="inline-start" />
              {goLabel}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmPublish
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={goIntent === "publish" ? "Publish this announcement?" : phase === "draft" ? "Schedule this announcement?" : "Change who can see it?"}
        confirmLabel={goLabel}
        cancelLabel="Keep editing"
        icon={GoIcon}
        plan={plan}
        audience={values.audience}
        notification={!notifiedAt && reach[values.audience].total > 0 ? { title: values.title.trim(), body: summaryOf(values, 160), category: values.category } : null}
        warning={
          values.audience === "public" && link && isMembersOnlyPath(link)
            ? "The button opens a page for members, so families will be asked to sign in."
            : null
        }
        pending={pending}
        onConfirm={() => confirming && save(confirming)}
      />
      <AlertDialog open={meanwhile !== null} onOpenChange={(open) => !open && decide(false)}>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            // The Save button was busy when this opened, so there is nowhere to go back to. The choice is next to it now.
            event.preventDefault();
            document.getElementById(`${id}-again`)?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-semibold">Ask everyone to confirm again?</AlertDialogTitle>
            <AlertDialogDescription>
              {plural(meanwhile ?? 0, "person", "people")} confirmed the earlier text while you were editing, and nothing is saved yet. If your
              change matters to them, ask again: it shows as unread, and they confirm the new text.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            {[false, true].map((again) => (
              <Button
                key={String(again)}
                type="button"
                variant={again ? "default" : "outline"}
                disabled={pending}
                onClick={() => {
                  decide(again);
                  save(goIntent, again);
                }}
              >
                {again ? "Save and ask again" : "Save without asking"}
              </Button>
            ))}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <UnsavedGuard dirty={dirty} />
    </form>
  );
}

function DateTimeFields({
  id,
  labels,
  date,
  time,
  min,
  onChange,
  problems,
}: {
  id: string;
  labels: [string, string];
  date: string;
  time: string;
  min: string;
  onChange: (date: string, time: string) => void;
  problems: [string | undefined, string | undefined];
}) {
  const fields = [
    { type: "date", value: date, min, change: (value: string) => onChange(value, time) },
    { type: "time", value: time, min: undefined, change: (value: string) => onChange(date, value) },
  ] as const;
  return (
    <div className="grid gap-4 sm:max-w-md sm:grid-cols-2">
      {fields.map((field, index) => (
        <div key={field.type} className="grid content-start gap-2">
          <Label htmlFor={`${id}-${field.type}`} className="text-sm font-semibold">
            {labels[index]}
          </Label>
          <Input
            id={`${id}-${field.type}`}
            type={field.type}
            value={field.value}
            min={field.min}
            onChange={(event) => field.change(event.target.value)}
            aria-invalid={problems[index] ? true : undefined}
            aria-describedby={problems[index] ? `${id}-${field.type}-problem` : undefined}
            className="h-10 tabular-nums"
          />
          <FieldProblem id={`${id}-${field.type}-problem`}>{problems[index]}</FieldProblem>
        </div>
      ))}
    </div>
  );
}
