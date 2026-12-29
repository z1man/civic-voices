import Link from "next/link";
import { CalendarPlus, Clock, Info, MapPin } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { JoinBand } from "@/modules/site/components/join-band";
import { MonthCard } from "@/modules/site/components/month-card";
import { CALENDAR_FEED, NextMeetingTicket } from "@/modules/site/components/next-meeting-ticket";
import { Reveal } from "@/modules/site/components/reveal";
import { SiteHeading } from "@/modules/site/components/site-heading";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { TermPlan } from "@/modules/site/components/term-plan";
import { listPublicMeetings } from "@/modules/site/meetings";
import { excludedMeetingDates, formatMeetingDate, getMeetingSchedule, getNextMeeting, termName, termRangeLabel, type MeetingSchedule } from "@/modules/site/schedule";
import { pageMetadata } from "@/modules/site/seo";

const { schedule: s } = CLUB;

export const metadata = pageMetadata({
  title: "Meeting schedule",
  description: `${CLUB.name} meets ${s.weekdayLabel.toLowerCase()}, ${s.timeLabel}, at ${s.location} — ${termName()}, ${termRangeLabel()}. Every date, and what we do at each meeting.`,
  path: "/schedule",
});

/** Everything that differs from "every Tuesday": days without a meeting, cancellations and extra meetings. */
function changesTo(schedule: MeetingSchedule): { date: string; label: string; what: string }[] {
  const listed = new Set(schedule.meetings.map((meeting) => meeting.date));
  return [
    ...excludedMeetingDates().filter((day) => !listed.has(day.date)).map((day) => ({ ...day, what: "No meeting" })),
    ...schedule.meetings
      .filter((meeting) => meeting.cancelled || meeting.special)
      .map((meeting) => ({ date: meeting.date, label: formatMeetingDate(meeting, "long"), what: meeting.cancelled ? "Cancelled" : "Extra meeting" })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}

export default async function SchedulePage() {
  const now = new Date();
  const meetings = await listPublicMeetings(now);
  const schedule = getMeetingSchedule(now, meetings);
  const next = getNextMeeting(now, meetings);
  const changes = changesTo(schedule);
  const percent = schedule.total ? Math.round((schedule.completed / schedule.total) * 100) : 0;

  return (
    <>
      <SitePageHeader
        eyebrow={termName()}
        title="Meeting schedule"
        description={`${s.weekdayLabel}, ${termRangeLabel()} · ${s.timeLabel} at ${s.location}.`}
        emoji="calendar"
        tone="coral"
        actions={
          <Button asChild size="lg" className="h-11 rounded-full px-5">
            <a href={CALENDAR_FEED}>
              <CalendarPlus aria-hidden data-icon="inline-start" />
              Add to calendar
            </a>
          </Button>
        }
      />

      <Container className="py-12 sm:py-16">
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="relative flex items-center rounded-2xl bg-sun-soft/60 px-3 py-8 ring-1 ring-sun/30 sm:px-10 sm:py-10 dark:bg-card/60 dark:ring-foreground/8">
            <NextMeetingTicket next={next} className="mx-auto w-full max-w-lg" />
          </div>

          <section aria-labelledby="term-progress-title" className="rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="term-progress-title" className="font-sans text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Term progress
                </h2>
                <p className="mt-2 font-display text-5xl leading-none font-semibold tracking-tight tabular-nums">
                  {schedule.completed}
                  <span className="text-2xl text-muted-foreground"> / {schedule.total}</span>
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">meetings done this term</p>
              </div>
              <Emoji name="spiral-notepad" size={56} decorative className="rotate-6" />
            </div>
            <div aria-hidden className="mt-5 h-2.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-coral" style={{ width: `${Math.max(percent, schedule.completed ? 4 : 0)}%` }} />
            </div>
            <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-border/70 pt-6 text-sm sm:grid-cols-2">
              <div className="relative pl-6.5">
                <dt className="font-semibold">
                  <Clock aria-hidden className="absolute top-0.5 left-0 size-4 text-coral-ink" />
                  {s.weekdayLabel}
                </dt>
                <dd className="text-muted-foreground">{s.timeLabel} (Pacific Time)</dd>
              </div>
              <div className="relative pl-6.5">
                <dt className="font-semibold">
                  <MapPin aria-hidden className="absolute top-0.5 left-0 size-4 text-coral-ink" />
                  {s.location}
                </dt>
                <dd className="text-muted-foreground">{CLUB.city}</dd>
              </div>
            </dl>
          </section>
        </div>

        <TermPlan schedule={schedule} />

        <section aria-labelledby="all-dates-title" className="mt-20 sm:mt-24">
          <SiteHeading
            id="all-dates-title"
            eyebrow="All dates"
            title={`${schedule.weekly} ${s.weekdayLabel} this term`}
            description={`From ${termRangeLabel()}. Past meetings are marked done; the next one is highlighted.`}
          />
          {schedule.meetings.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border bg-card/40 px-6 py-12 text-center text-muted-foreground">
              Meeting dates will be posted here soon.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {schedule.months.map((month, i) => (
                <li key={month.key}>
                  <Reveal delay={(i % 3) * 70} className="h-full">
                    <MonthCard month={month} />
                  </Reveal>
                </li>
              ))}
              <li>
                <Reveal delay={(schedule.months.length % 3) * 70} className="h-full">
                  <section
                    aria-labelledby="schedule-notes-title"
                    className="h-full rounded-2xl border border-dashed border-border bg-card/40 p-5 sm:p-6"
                  >
                    <div className="flex items-center gap-2.5">
                      <Info aria-hidden className="size-5 text-sky-ink" />
                      <h3 id="schedule-notes-title" className="font-display text-xl font-semibold">
                        Holidays &amp; changes
                      </h3>
                    </div>
                    <p className="mt-3 text-[0.9375rem] text-muted-foreground">
                      {changes.length > 0
                        ? "These dates are different from the weekly schedule."
                        : "No changes so far. Cancelled and extra meetings show up here."}
                    </p>
                    {changes.length > 0 && (
                      <ul className="mt-4 space-y-2 text-sm">
                        {changes.map((day) => (
                          <li key={day.date} className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2">
                            <time dateTime={day.date} className="font-medium">
                              {day.label}
                            </time>
                            <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{day.what}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-4 text-sm text-muted-foreground">
                      Questions about a date?{" "}
                      <Link href="/faq" className="font-semibold text-primary underline-offset-4 hover:underline">
                        Read the FAQ
                      </Link>
                      .
                    </p>
                  </section>
                </Reveal>
              </li>
            </ul>
          )}
        </section>
      </Container>

      <JoinBand />
    </>
  );
}
