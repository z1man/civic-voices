import Link from "next/link";
import { ArrowRight, Check, Circle, ClipboardCheck, MapPin, Video } from "lucide-react";
import { DateTile } from "@/components/shared/date-tile";
import { RefreshAt } from "@/components/shared/refresh-at";
import { RelativeTime } from "@/components/shared/relative-time";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { formatDay, formatTimeRange, startsLabel } from "@/lib/dates";
import { plural, urlHost } from "@/lib/text";
import type { Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { sessionPhase } from "../../service";
import { canTakeAttendance, staffRefreshAt } from "../logic";
import type { ClassOverview, SessionSummary, WaitingWork } from "../queries";
import { Pill, SessionPill } from "./pills";

export const CARD = "rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8";

/** A row of numbers with hairlines between them. */
export function StatStrip({ stats }: { stats: { label: string; value: React.ReactNode; hint?: string }[] }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border/80 shadow-xs ring-1 ring-foreground/8", stats.length === 4 && "@2xl:grid-cols-4", stats.length === 3 && "@2xl:grid-cols-3")}>
      {stats.map((stat) => (
        <div key={stat.label} className="flex flex-col bg-card px-4 py-3.5 @max-2xl:last:odd:col-span-2 sm:px-5">
          <dt className="text-xs font-medium text-muted-foreground">{stat.label}</dt>
          <dd className="mt-0.5 font-display text-2xl leading-tight font-semibold tabular-nums">{stat.value}</dd>
          {stat.hint && <dd className="mt-0.5 text-xs text-muted-foreground">{stat.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

const percent = (value: number | null) => (value === null ? "–" : `${value}%`);

export function OverviewStats({ stats }: Pick<ClassOverview, "stats">) {
  return (
    <StatStrip
      stats={[
        { label: "Students", value: stats.students },
        { label: "To grade", value: stats.waiting },
        { label: "Attendance", value: percent(stats.attendance), hint: stats.attendance === null ? "Nothing marked yet" : "Present or late" },
        { label: "Class average", value: percent(stats.average), hint: stats.average === null ? "No scores returned" : "Returned scores" },
      ]}
    />
  );
}

/** What a draft still needs, in the order most teachers do it. Everything is optional except pressing Publish. */
export function SetupPanel({ overview, publish }: { overview: ClassOverview; publish: React.ReactNode }) {
  const { klass, setup, stats } = overview;
  const base = `/admin/classes/${klass.id}`;
  const steps = [
    { done: setup.sessions > 0, label: "Plan the sessions", detail: setup.sessions > 0 ? plural(setup.sessions, "session") : "One at a time, or a weekly series", href: `${base}/sessions` },
    { done: setup.materials > 0, label: "Add materials", detail: setup.materials > 0 ? plural(setup.materials, "material") : "Handouts, links, lessons, and quizzes", href: `${base}/materials` },
    { done: setup.assignments > 0, label: "Write the first assignment", detail: setup.assignments > 0 ? plural(setup.assignments, "assignment") : "Keep it as a draft until you need it", href: `${base}/assignments` },
    {
      done: stats.students > 0,
      label: "Add students",
      detail: stats.students > 0 ? plural(stats.students, "student") : klass.enrollment === "closed" ? "Only teachers can add them" : "Or let them join once it's published",
      href: `${base}/people`,
    },
  ];
  return (
    <section aria-labelledby="setup-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-primary/25 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h2 id="setup-title" className="font-display text-xl font-semibold tracking-tight">
            Get the class ready
          </h2>
          <p className="max-w-xl text-sm text-muted-foreground">Only its teachers can see this draft. Publish it when you&apos;re ready for students; you can keep adding things after that.</p>
        </div>
        {publish}
      </div>
      <ul className="mt-5 grid gap-2 @xl:grid-cols-2">
        {steps.map((step) => (
          <li key={step.label}>
            <Link
              href={step.href}
              className="group flex items-center gap-3 rounded-lg px-3 py-2.5 ring-1 ring-foreground/8 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {step.done ? (
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-leaf-strong text-on-leaf">
                  <Check aria-hidden className="size-3.5" />
                </span>
              ) : (
                <Circle aria-hidden className="size-6 shrink-0 text-muted-foreground/50" strokeWidth={1.5} />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">
                  {step.label}
                  <span className="sr-only">{step.done ? " (done)" : ""}</span>
                </span>
                <span className="block text-xs text-muted-foreground">{step.detail}</span>
              </span>
              <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const SHOWN = 8;

export const gradeHref = (classId: string, work: Pick<WaitingWork, "assignmentId" | "userId">) =>
  `/admin/classes/${classId}/assignments/${work.assignmentId}/grade/${work.userId}`;

/** Everything that waits for the teacher: turned-in work (longest wait first) and recent sessions without attendance. */
export function WaitingPanel({ overview }: { overview: Pick<ClassOverview, "klass" | "waiting" | "unmarked"> }) {
  const { klass, waiting, unmarked } = overview;
  const base = `/admin/classes/${klass.id}`;
  return (
    <section id="to-grade" aria-labelledby="waiting-title" className="scroll-mt-20 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="waiting-title" className="font-display text-xl font-semibold tracking-tight">
          Waiting for you
        </h2>
        {waiting.length > 0 && (
          <Button asChild>
            <Link href={gradeHref(klass.id, waiting[0])}>
              <ClipboardCheck aria-hidden data-icon="inline-start" />
              Start grading
            </Link>
          </Button>
        )}
      </div>
      {unmarked.length > 0 && (
        <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
          {unmarked.map((session) => (
            <li key={session.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
              <p className="min-w-0 text-sm">
                <span className="font-medium">{session.title}</span>
                <span className="text-muted-foreground"> · {formatDay(session.startsAt)} · no attendance yet</span>
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href={`${base}/sessions/${session.id}`}>
                  Take attendance<span className="sr-only"> for {session.title}</span>
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {waiting.length > 0 ? (
        <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
          <ul className="divide-y divide-border/70">
            {waiting.slice(0, SHOWN).map((work) => (
              <li key={`${work.assignmentId}:${work.userId}`} className="relative flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-muted/50 sm:px-5">
                <UserAvatar avatar={work.avatar} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link
                    href={gradeHref(klass.id, work)}
                    className="text-sm font-medium outline-none after:absolute after:inset-0 hover:underline focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                  >
                    {work.displayName}
                    <span className="sr-only">, </span>
                    <span className="font-normal text-muted-foreground @max-xl:block @xl:before:content-['_·_']">{work.assignmentTitle}</span>
                  </Link>
                  {work.submittedAt && (
                    <p className="text-xs text-muted-foreground">
                      {work.attempt > 1 ? `Version ${work.attempt} turned in ` : "Turned in "}
                      <RelativeTime date={work.submittedAt} />
                    </p>
                  )}
                </div>
                <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  {work.late && <Pill tone="sun">Late</Pill>}
                  {work.graded && <Pill tone="sky">Not returned</Pill>}
                </span>
              </li>
            ))}
          </ul>
          {waiting.length > SHOWN && (
            <p className="border-t border-border/70 px-5 py-3 text-sm">
              <Link href={`${base}/assignments`} className="font-medium text-primary underline-offset-4 hover:underline">
                {waiting.length - SHOWN} more in Assignments
              </Link>
            </p>
          )}
        </div>
      ) : (
        unmarked.length === 0 && (
          <p className="flex items-start gap-3 rounded-xl bg-card px-4 py-3.5 text-sm shadow-xs ring-1 ring-foreground/8 sm:px-5">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-leaf-soft text-leaf-ink">
              <Check className="size-3.5" />
            </span>
            <span className="mt-0.5">
              <span className="font-medium">You&apos;re all caught up.</span> <span className="text-muted-foreground">Turned-in work appears here, longest wait first.</span>
            </span>
          </p>
        )
      )}
    </section>
  );
}

export function NextSessionCard({ session, classId, tone, now }: { session: SessionSummary | null; classId: string; tone: Tone; now: Date }) {
  const sessionsHref = `/admin/classes/${classId}/sessions`;
  if (!session) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Nothing is planned.</p>
        <Button asChild variant="outline" size="sm">
          <Link href={sessionsHref}>Plan a session</Link>
        </Button>
      </div>
    );
  }
  const phase = sessionPhase(session, now);
  const open = canTakeAttendance(session, now);
  return (
    <div className="grid gap-4">
      <RefreshAt at={staffRefreshAt(session, now)?.toISOString() ?? null} />
      <div className="flex gap-4">
        <DateTile date={session.startsAt} size="sm" tone={tone} />
        <div className="min-w-0 space-y-1.5">
          <p className="leading-snug font-semibold">{session.title}</p>
          <p className="text-sm text-muted-foreground">
            {formatDay(session.startsAt, "long")}, {formatTimeRange(session.startsAt, session.endsAt)}
          </p>
          <SessionPill phase={phase} label={phase === "upcoming" ? startsLabel(session.startsAt, session.endsAt, now) : undefined} />
        </div>
      </div>
      <SessionPlace place={session.place} room={session.room} />
      <div className="flex flex-wrap gap-2">
        <Button asChild variant={open ? "default" : "outline"} size="sm">
          <Link href={`${sessionsHref}/${session.id}`}>{open ? "Take attendance" : "Open session"}</Link>
        </Button>
        {session.room && (
          <Button asChild variant="outline" size="sm">
            <a href={session.room} target="_blank" rel="noopener noreferrer">
              <Video aria-hidden data-icon="inline-start" />
              Online room
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}

export function SessionPlace({ place, room }: { place: string; room: string | null }) {
  if (!place && !room) return <p className="text-sm text-muted-foreground">No place or online room yet.</p>;
  return (
    <ul className="grid gap-1.5 text-sm">
      {place && (
        <li className="flex items-start gap-2">
          <MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-words">{place}</span>
        </li>
      )}
      {room && (
        <li className="flex items-start gap-2">
          <Video aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-words">Online at {urlHost(room)}</span>
        </li>
      )}
    </ul>
  );
}
