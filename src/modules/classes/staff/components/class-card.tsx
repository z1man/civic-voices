import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardCheck, Users } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { formatTimeRange } from "@/lib/dates";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { sessionPhase } from "../../service";
import { canTakeAttendance } from "../logic";
import type { StaffClassCard, TodaySession } from "../queries";
import { ClassStatusPill } from "./pills";

const names = new Intl.ListFormat("en-US", { type: "conjunction" });

function Fact({ icon: Icon, label, className, children }: { icon: typeof Users; label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon aria-hidden className="size-4 shrink-0" />
        {label}
      </dt>
      <dd className="truncate pl-6 text-sm leading-6 font-medium">{children}</dd>
    </div>
  );
}

/** One class in the list: what's next, how many students, and what is waiting to be graded. */
export function ClassCard({ card }: { card: StaffClassCard }) {
  const href = `/admin/classes/${card.id}`;
  return (
    <li className="@container relative flex flex-col gap-4 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3.5">
        <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-xl", tone(card.tone).softBg)}>
          <Emoji name={card.emoji} size={32} decorative />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-snug font-semibold">
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0 after:rounded-xl hover:underline hover:decoration-foreground/30 hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              {card.title}
            </Link>
          </h2>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{card.summary}</p>
          {!card.teaching && card.teachers.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Taught by {names.format(card.teachers)}</p>}
        </div>
        {card.status !== "active" && <ClassStatusPill status={card.status} />}
      </div>
      <dl className="mt-auto grid grid-cols-2 gap-x-3 gap-y-3 border-t border-border/70 pt-4 @sm:grid-cols-[1.9fr_1fr_1.15fr]">
        <Fact icon={CalendarDays} label="Next session" className="@max-sm:col-span-2">
          {card.nextSession ? formatClub(card.nextSession.startsAt, "EEE, MMM d · h:mm a") : <span className="font-normal text-muted-foreground">None planned</span>}
        </Fact>
        <Fact icon={Users} label="Students">
          {card.capacity ? `${card.students} of ${card.capacity}` : card.students}
        </Fact>
        {card.status !== "draft" && (
          <Fact icon={ClipboardCheck} label="Turned in">
            {card.waiting > 0 ? (
              <Link
                href={`${href}#to-grade`}
                className="relative z-10 inline-flex items-center rounded-full bg-sun-strong px-2 text-xs leading-5 font-semibold text-on-sun outline-none hover:bg-sun/85 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {card.waiting} to grade
              </Link>
            ) : (
              <span className="font-normal text-muted-foreground">All graded</span>
            )}
          </Fact>
        )}
      </dl>
    </li>
  );
}

/** Today's sessions across classes, with the one thing a teacher does during class: take attendance. */
export function TodayPanel({ sessions, now }: { sessions: TodaySession[]; now: Date }) {
  if (sessions.length === 0) return null;
  return (
    <section aria-labelledby="today-title" className="relative mb-8 overflow-hidden rounded-2xl bg-midnight p-5 text-paper shadow-sm sm:p-6">
      <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 text-paper opacity-20 [--pattern-color:currentColor]" />
      <h2 id="today-title" className="relative font-sans text-xs font-semibold tracking-[0.14em] text-sun uppercase">
        Today
      </h2>
      <ul className="relative mt-2 divide-y divide-paper/15">
        {sessions.map((session) => {
          const phase = sessionPhase(session, now);
          const href = `/admin/classes/${session.classId}/sessions/${session.id}`;
          const open = canTakeAttendance(session, now);
          return (
            <li key={session.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3 first:pt-1 last:pb-0">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-display text-xl leading-tight font-semibold tracking-tight">
                  {session.title}
                  {phase === "live" && (
                    <span className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold tracking-normal text-sun">
                      <span aria-hidden className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
                      Live now
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm text-paper/80">
                  {session.classTitle} · {formatTimeRange(session.startsAt, session.endsAt)}
                  {session.place ? ` · ${session.place}` : session.room ? " · Online" : ""}
                </p>
              </div>
              <Button asChild className="h-10 bg-sun px-4 text-midnight hover:bg-sun/90 focus-visible:ring-paper/60">
                <Link href={href}>
                  {!open ? "Open session" : session.marked > 0 ? `Attendance: ${session.marked} of ${plural(session.students, "student")}` : "Take attendance"}
                  <span className="sr-only"> for {session.title}</span>
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
