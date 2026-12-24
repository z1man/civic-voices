"use client";

import { startTransition, useEffect, useEffectEvent, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, CircleCheck, EyeOff, History, PencilLine, RefreshCw, Send, type LucideIcon } from "lucide-react";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Markdown } from "@/components/shared/markdown";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useServerAction } from "@/hooks/use-server-action";
import { cn } from "@/lib/utils";
import { CLASS_LIMITS } from "../../constants";
import { formatScore, scorePercent } from "../../service";
import { gradeWorkAction, type GradeInput } from "../actions";
import { scoreText, STAFF_WORK_META } from "../logic";
import type { GradeResult } from "../mutations";
import type { QueueEntry } from "../queries";
import { BusyButton } from "./form";

export type GradingWork = {
  attempt: number;
  returned: boolean;
  gradedAt: string | null;
  score: number | null;
  feedback: string;
  /** Score and feedback were given to an earlier version. */
  fromEarlierVersion: boolean;
};

export type GradingProps = {
  classId: string;
  assignmentId: string;
  points: number | null;
  student: { userId: string; displayName: string };
  work: GradingWork | null;
  queue: QueueEntry[];
  previous: QueueEntry | null;
  next: QueueEntry | null;
  nextWaiting: QueueEntry | null;
  waitingLeft: number;
  breadcrumb: React.ReactNode;
  header: React.ReactNode;
  /** The turned-in work. */
  children: React.ReactNode;
};

/** The panel is narrower than the editor expects: keep the first three tools and drop the syntax reminder. */
const SLIM_EDITOR = "[&_[role=toolbar]>button:nth-child(n+4)]:hidden [&_[data-slot=tabs]>div:last-child>span:first-child]:hidden";

type Grade = { score: string; feedback: string };

const BLANK: Grade = { score: "", feedback: "" };
const sameScore = (a: string, b: string) => a.trim() === b.trim() || (!!a.trim() && !!b.trim() && Number(a) === Number(b));
const sameGrade = (a: Grade, b: Grade) => sameScore(a.score, b.score) && a.feedback.trim() === b.feedback.trim();

/** A score and feedback that aren't in the form: from the last version, or typed before the work changed. */
function OtherGrade({
  icon: Icon,
  title,
  grade,
  points,
  open,
  onStart,
}: {
  icon: LucideIcon;
  title: string;
  grade: Grade;
  points: number | null;
  open?: boolean;
  onStart?: () => void;
}) {
  return (
    <details open={open} className="rounded-lg bg-muted/60 px-3.5 py-3 text-sm">
      <summary className="flex cursor-pointer items-center gap-2 rounded-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        {title}
      </summary>
      <div className="mt-3 grid gap-3">
        {points !== null && <p className="font-semibold tabular-nums">{formatScore(grade.score.trim() ? Number(grade.score) : null, points)}</p>}
        <Markdown source={grade.feedback} size="sm" />
        {onStart && (
          <Button type="button" variant="outline" size="sm" className="w-fit" onClick={onStart}>
            Start from this
          </Button>
        )}
      </div>
    </details>
  );
}

/**
 * One student's work beside its score and feedback. The work can change while the teacher types: students take it back,
 * co-teachers grade it. So every save says what was on screen when the typing started, and the server refuses when that
 * isn't true anymore. What was typed isn't lost: following a link saves it privately first, and asks when that would
 * change what the student sees or can't be done.
 */
export function GradingWorkspace(props: GradingProps) {
  const { classId, assignmentId, points, student, work, queue, previous, next, nextWaiting, waitingLeft, breadcrumb, header, children } = props;
  const router = useRouter();
  const { pending, result, run, reset } = useServerAction<GradeResult>();
  const [loading, startLoading] = useTransition();
  /** Unsaved changes and the work they were made for. Null while the form shows what is stored. */
  const [typed, setTyped] = useState<(Grade & { seen: GradingWork | null }) | null>(null);
  /** Unsaved changes from before the teacher loaded a newer version or a newer grade. */
  const [kept, setKept] = useState<Grade | null>(null);
  const [done, setDone] = useState<GradeResult["status"] | null>(null);
  /** The question on the way out. Its text is null when the changes would show up for the student. */
  const [leaving, setLeaving] = useState<{ open: boolean; href: string; text: string | null }>({ open: false, href: "", text: null });
  /** A link pressed while a save was still running: followed as soon as it is done. */
  const afterSave = useRef<string | null>(null);
  const goOn = useRef<HTMLAnchorElement>(null);

  const stored: Grade = work && !work.fromEarlierVersion ? { score: scoreText(work.score), feedback: work.feedback } : BLANK;
  // Kept changes go back into the form, but never over a grade this version has by now. That one stays in view.
  const aside = work ? (sameGrade(stored, BLANK) ? null : kept) : typed && !sameGrade(typed, BLANK) ? typed : kept;
  const { score, feedback } = typed ?? (aside ? stored : (kept ?? stored));
  const seen = typed?.seen ?? work;
  const changed = !!work && !sameGrade({ score, feedback }, stored);
  const unsaved = changed || !!aside;
  // The answer arrives a moment before the page around it, which still says "not returned" until then.
  const returned = done === "returned" && !pending;
  const hrefFor = (userId: string) => `/admin/classes/${classId}/assignments/${assignmentId}/grade/${userId}`;
  const stale = !!getFieldError(result, "stale");

  useEffect(() => {
    if (returned) goOn.current?.focus();
  }, [returned]);

  function edit(change: Partial<Grade>) {
    // What is typed while a save runs belongs to the page that comes back.
    setTyped((current) => ({ score, feedback, seen: pending ? null : work, ...current, ...change }));
    setDone(null);
    if (result) reset();
  }

  function submit(intent: GradeInput["intent"], { onSaved, onRefused }: { onSaved?: () => void; onRefused?: (problem: string) => void } = {}) {
    if (!work || !seen || pending) return;
    const sent = { score, feedback };
    const input: GradeInput = {
      classId,
      assignmentId,
      userId: student.userId,
      attempt: seen.attempt,
      returned: seen.returned,
      gradedAt: seen.gradedAt,
      shown: { score: seen.score, feedback: seen.feedback },
      score: points === null ? "" : score,
      feedback,
      intent,
    };
    run(() => gradeWorkAction(input), {
      toastError: false,
      // Returning is confirmed in place, next to the link to the next student.
      toastSuccess: intent === "save" || seen.returned,
      onSuccess: (data) => {
        setDone(data.status);
        // Together with the page that comes back, so the text doesn't flicker. Changes made during the save stay.
        startTransition(() => {
          setKept(null);
          setTyped((current) => (current && !sameGrade(current, sent) ? { ...current, seen: null } : null));
        });
        onSaved?.();
      },
      onError: onRefused,
    });
  }

  function loadLatest() {
    startLoading(() => {
      if (changed && !sameGrade({ score, feedback }, BLANK)) setKept({ score, feedback });
      setTyped(null);
      reset();
      router.refresh();
    });
  }

  const ask = (href: string, text: string | null) => setLeaving({ open: true, href, text });
  const stay = () => setLeaving((current) => ({ ...current, open: false }));
  const askAfter = (href: string) => (problem: string) => ask(href, `${problem} If you leave now, what you typed is gone.`);

  function go(href: string) {
    if (pending) afterSave.current = href;
    else if (!unsaved) router.push(href);
    else if (!changed) ask(href, "What you typed before isn't saved. If you leave now, it's gone.");
    else if (seen?.returned) ask(href, null);
    else submit("save", { onSaved: () => router.push(href), onRefused: askAfter(href) });
  }

  const saveFinished = useEffectEvent(() => {
    const href = afterSave.current;
    afterSave.current = null;
    if (!href) return;
    if (result && !result.ok) askAfter(href)(result.error);
    else go(href);
  });

  useEffect(() => {
    if (!pending) saveFinished();
  }, [pending]);

  const leave = useEffectEvent((event: MouseEvent) => {
    const link = event.target instanceof Element ? event.target.closest("a") : null;
    if (!link || link.target || link.hasAttribute("download") || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(link.href);
    if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
    event.preventDefault();
    event.stopPropagation();
    go(url.pathname + url.search + url.hash);
  });

  useEffect(() => {
    if (!unsaved) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    const click = (event: MouseEvent) => leave(event);
    window.addEventListener("beforeunload", ask);
    // While capturing, so it runs before the links' own handlers: the breadcrumb and the sidebar are covered too.
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", ask);
      document.removeEventListener("click", click, true);
    };
  }, [unsaved]);

  function shortcuts(event: React.KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (event.key === "Enter") {
      event.preventDefault();
      submit("return");
    } else if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      if (!work?.returned && changed) submit("save");
    }
  }

  const step = (entry: QueueEntry | null, label: string, Icon: typeof ChevronLeft) =>
    entry ? (
      <Button asChild variant="outline" size="icon">
        <Link href={hrefFor(entry.userId)} aria-label={`${label}: ${entry.displayName}`} title={entry.displayName}>
          <Icon aria-hidden />
        </Link>
      </Button>
    ) : (
      <Button type="button" variant="outline" size="icon" disabled aria-label={label}>
        <Icon aria-hidden />
      </Button>
    );

  const typedBefore = aside && (
    <OtherGrade
      open
      icon={PencilLine}
      title="What you typed before"
      grade={aside}
      points={points}
      onStart={
        work
          ? () => {
              edit(aside);
              setKept(null);
            }
          : undefined
      }
    />
  );
  const percent = scorePercent(score.trim() === "" || Number.isNaN(Number(score)) ? null : Number(score), points);

  return (
    <div className="@container">
      {breadcrumb}
      <div className="mt-4 mb-6 flex flex-col gap-4 border-b border-border/80 pb-5 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        {header}
        <nav aria-label="Students" className="flex items-center gap-2">
          {step(previous, "Previous student", ChevronLeft)}
          <NativeSelect
            aria-label="Go to a student"
            value={student.userId}
            disabled={pending}
            onChange={(event) => go(hrefFor(event.target.value))}
            className="min-w-0 flex-1 @2xl:w-60 @2xl:flex-none"
          >
            {queue.map((entry) => (
              <NativeSelectOption key={entry.userId} value={entry.userId}>
                {entry.displayName} ({STAFF_WORK_META[entry.state].label})
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {step(next, "Next student", ChevronRight)}
        </nav>
      </div>

      <div className="grid items-start gap-6 @3xl:grid-cols-12">
        <div className="min-w-0 @3xl:col-span-7">{children}</div>
        <section aria-labelledby="grade-title" className="min-w-0 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 @3xl:sticky @3xl:top-20 @3xl:col-span-5">
          <h2 id="grade-title" className="font-display text-lg font-semibold">
            {points === null ? "Feedback" : "Score and feedback"}
          </h2>
          {!work ? (
            <div className="mt-2 grid gap-4">
              <p className="text-sm text-muted-foreground">There&apos;s nothing to grade yet.</p>
              {typedBefore}
            </div>
          ) : (
            <form
              noValidate
              onKeyDown={shortcuts}
              onSubmit={(event) => {
                event.preventDefault();
                submit("return");
              }}
              className="mt-4 grid grid-cols-1 gap-4"
            >
              {typedBefore}
              {work.fromEarlierVersion && (
                <OtherGrade
                  icon={History}
                  title="What you gave the last version"
                  grade={{ score: scoreText(work.score), feedback: work.feedback }}
                  points={points}
                  onStart={() => edit({ score: scoreText(work.score), feedback: work.feedback })}
                />
              )}
              {points !== null && (
                <div className="grid gap-2">
                  <Label htmlFor="score">Score</Label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Input
                      id="score"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min={0}
                      max={points}
                      value={score}
                      onChange={(event) => edit({ score: event.target.value })}
                      aria-describedby="score-max"
                      className="h-11 w-24 text-lg font-semibold tabular-nums"
                    />
                    <span id="score-max" className="text-sm text-muted-foreground tabular-nums">
                      out of {points}
                      {percent !== null && percent >= 0 && percent <= 100 && ` · ${percent}%`}
                    </span>
                    <Button type="button" variant="ghost" size="sm" className="ml-auto text-muted-foreground" onClick={() => edit({ score: String(points) })}>
                      Full marks
                    </Button>
                  </div>
                </div>
              )}
              <MarkdownEditor
                name="feedback"
                label="Feedback"
                rows={8}
                maxLength={CLASS_LIMITS.feedback}
                value={feedback}
                onValueChange={(value) => edit({ feedback: value })}
                placeholder="What worked, and one thing to try next"
                helperText={false}
                className={SLIM_EDITOR}
              />
              <FormMessage result={result && !result.ok ? result : null} />
              {stale && (
                <BusyButton type="button" variant="outline" size="sm" className="w-fit" busy={loading} onClick={loadLatest}>
                  <RefreshCw aria-hidden data-icon="inline-start" />
                  Load the latest version
                </BusyButton>
              )}
              {work.returned ? (
                <>
                  <BusyButton type="submit" busy={pending} disabled={!changed}>
                    Update returned work
                  </BusyButton>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {student.displayName} already has this back. Changes show up right away, with a notification.
                  </p>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    <BusyButton type="submit" busy={pending} className="flex-1">
                      <Send aria-hidden data-icon="inline-start" />
                      Return to student
                    </BusyButton>
                    <Button type="button" variant="outline" disabled={pending || !changed} onClick={() => submit("save")}>
                      Save
                    </Button>
                  </div>
                  <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                    <EyeOff aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                    <span>
                      <span className="font-medium text-foreground">Save</span> keeps this between teachers. {student.displayName} sees the {points === null ? "" : "score and "}
                      feedback when you return it.
                    </span>
                  </p>
                </>
              )}
              <p className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex">
                <Kbd>Ctrl</Kbd>
                <Kbd>Enter</Kbd> {work.returned ? "update" : "return"}
                {!work.returned && (
                  <>
                    <span aria-hidden className="mx-1">
                      ·
                    </span>
                    <Kbd>Ctrl</Kbd>
                    <Kbd>S</Kbd> save
                  </>
                )}
              </p>
            </form>
          )}
          {returned && (
            <div role="status" className="mt-4 grid gap-3 rounded-lg bg-leaf-soft px-3.5 py-3 text-sm text-leaf-ink">
              <p className="flex items-center gap-2 font-medium">
                <CircleCheck aria-hidden className="size-4 shrink-0" />
                Returned to {student.displayName}
              </p>
            </div>
          )}
          {(nextWaiting || returned) && (
            <Link
              ref={goOn}
              href={nextWaiting ? hrefFor(nextWaiting.userId) : `/admin/classes/${classId}/assignments/${assignmentId}`}
              className={cn(
                "group mt-4 flex items-center justify-between gap-3 rounded-lg px-3.5 py-3 text-sm ring-1 ring-foreground/10 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
                returned && "ring-primary/40",
              )}
            >
              <span className="min-w-0">
                <span className="block font-medium">{nextWaiting ? `Grade next: ${nextWaiting.displayName}` : "Back to the assignment"}</span>
                <span className="block text-xs text-muted-foreground">
                  {nextWaiting ? `${waitingLeft} ${waitingLeft === 1 ? "piece" : "pieces"} of work waiting` : "Nothing else is waiting here."}
                </span>
              </span>
              <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
          )}
        </section>
      </div>

      <Dialog open={leaving.open} onOpenChange={(open) => !open && stay()}>
        <DialogContent>
          <DialogHeader className="pr-8">
            <DialogTitle className="font-display text-xl leading-tight font-semibold">
              {leaving.text ? "Leave without saving?" : "Update the returned work first?"}
            </DialogTitle>
            <DialogDescription>
              {leaving.text ?? `You changed what ${student.displayName} already has back. Updating shows the change right away and sends a notification.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => router.push(leaving.href)}>
              {leaving.text ? "Leave without saving" : "Leave without updating"}
            </Button>
            {leaving.text ? (
              <Button type="button" autoFocus onClick={stay}>
                Stay here
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => {
                  stay();
                  submit("return", { onSaved: () => router.push(leaving.href), onRefused: askAfter(leaving.href) });
                }}
              >
                Update and go on
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
