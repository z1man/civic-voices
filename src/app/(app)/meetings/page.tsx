import type { Metadata } from "next";
import Link from "next/link";
import { CalendarSync, CalendarX2, Download, LockKeyhole, Settings2, Ticket } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { RefreshEvery } from "@/components/shared/refresh-every";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { CopyButton } from "@/modules/admin/components/copy-button";
import { AttendanceSummaryCard } from "@/modules/meetings/components/attendance-summary";
import { PastMeetings, UpcomingMeetings } from "@/modules/meetings/components/meeting-lists";
import { NextMeetingHero } from "@/modules/meetings/components/next-meeting-hero";
import { displayOrigin, siteOrigin } from "@/modules/meetings/origin";
import { getAttendanceSummary, getNextMeetingForUser, listMeetingsForMember } from "@/modules/meetings/queries";
import { formatMeetingDate, hasEnded } from "@/modules/meetings/service";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Meetings" };

const nav = APP_NAV.find((item) => item.href === "/meetings")!;

const STEPS = [
  "RSVP so leaders can plan snacks, seats, and activities.",
  "At the meeting, a leader puts a short code and a QR code on the screen.",
  "Scan it, or enter the code on the check-in page — you earn XP for coming.",
];

export default async function MeetingsPage() {
  const user = await requireUser();
  const now = new Date();
  const canAttend = can(user, "rewards.earn");
  const [meetings, next, summary, origin] = await Promise.all([
    listMeetingsForMember(user),
    getNextMeetingForUser(user, now),
    canAttend ? getAttendanceSummary(user.id, { now }) : Promise.resolve(null),
    siteOrigin(),
  ]);

  const upcoming = meetings.filter((meeting) => !hasEnded(meeting, now) && meeting.id !== next?.meeting.id);
  const past = meetings.filter((meeting) => hasEnded(meeting, now)).reverse();
  const rsvpDisabledReason = canAttend ? null : "Guests can follow the schedule — RSVPs and check-ins are for club members.";
  const checkInOpen = !!next?.checkInOpen && !next.attended && canAttend;
  const feedUrl = `${origin}/calendar.ics`;

  return (
    <>
      <PageHeader
        title={nav.label}
        description="Every club meeting in one place: what's next, RSVPs, check-in, agendas, and minutes."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <>
            {can(user, "meetings.manage") && (
              <Button asChild variant="outline">
                <Link href="/admin/meetings">
                  <Settings2 aria-hidden data-icon="inline-start" />
                  Meeting tools
                </Link>
              </Button>
            )}
            {canAttend && (
              <Button asChild variant={checkInOpen ? "default" : "outline"}>
                <Link href="/meetings/check-in">
                  <Ticket aria-hidden data-icon="inline-start" />
                  {checkInOpen ? "Check in now" : "Check in"}
                </Link>
              </Button>
            )}
          </>
        }
      />

      {/* "Check in now" appears by itself when a leader opens check-in. */}
      {canAttend && next && !next.attended && !next.checkInOpen && (next.phase === "today" || next.phase === "live") && (
        <RefreshEvery seconds={20} start={next.meeting.startsAt.toISOString()} end={next.meeting.endsAt.toISOString()} />
      )}
      {next?.cancelledBefore.map((cancelled) => (
        <div key={cancelled.id} role="note" className="mb-5 flex items-start gap-3 rounded-xl bg-coral-soft px-4 py-3.5 text-sm ring-1 ring-coral/30">
          <CalendarX2 aria-hidden className="mt-0.5 size-4 shrink-0 text-coral-ink" />
          <p>
            <strong className="font-semibold">No meeting on {formatMeetingDate(cancelled.startsAt, "long")}.</strong>{" "}
            {cancelled.cancelReason ?? "This meeting was cancelled."}
          </p>
        </div>
      ))}

      {meetings.length === 0 ? (
        <EmptyState
          size="lg"
          emoji="calendar"
          tone="coral"
          title="The meeting schedule is on its way"
          description="Club meetings will show up here as soon as the term's dates are posted. Check back soon!"
        />
      ) : (
        <>
          {next ? (
            <NextMeetingHero next={next} now={now} rsvpDisabledReason={rsvpDisabledReason} />
          ) : (
            <EmptyState
              variant="card"
              emoji="party-popper"
              tone="coral"
              title="That's a wrap for this term"
              description="Thanks for a great season of writing, speaking, and serving. Minutes from every meeting are below."
            />
          )}

          <div className="mt-12 grid gap-x-8 gap-y-12 lg:grid-cols-12">
            <div className="min-w-0 space-y-12 lg:col-span-8">
              <Section id="upcoming" title="Coming up" description="Tap a meeting for the agenda, details, and your RSVP.">
                {upcoming.length > 0 ? (
                  <UpcomingMeetings meetings={upcoming} now={now} />
                ) : (
                  <EmptyState
                    size="sm"
                    level={3}
                    emoji="spiral-notepad"
                    tone="coral"
                    title={next ? "That's the last meeting on the calendar" : "Nothing else scheduled"}
                    description="New dates and special sessions will appear here."
                  />
                )}
              </Section>

              <Section id="past" title="Past meetings" description="Catch up on minutes from meetings that already happened.">
                {past.length > 0 ? (
                  <PastMeetings meetings={past} showAttendance={canAttend} />
                ) : (
                  <EmptyState
                    size="sm"
                    level={3}
                    emoji="scroll"
                    tone="sun"
                    title="No past meetings yet"
                    description="After each meeting, its minutes and your check-in show up here."
                  />
                )}
              </Section>
            </div>

            <aside aria-label="Your attendance and calendar" className="min-w-0 space-y-8 lg:col-span-4">
              {summary && (
                <Section id="attendance" title="Your attendance" level={2}>
                  <AttendanceSummaryCard summary={summary} />
                </Section>
              )}

              <section aria-labelledby="how-check-in" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
                <h2 id="how-check-in" className="font-display text-lg font-semibold">
                  How check-in works
                </h2>
                <ol className="mt-3 grid gap-3 text-sm">
                  {STEPS.map((step, index) => (
                    <li key={step} className="flex gap-3">
                      <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-coral-soft text-xs font-bold text-coral-ink">
                        {index + 1}
                      </span>
                      <span className="text-muted-foreground">{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                  <LockKeyhole aria-hidden className="mt-px size-3.5 shrink-0" />
                  Your RSVPs and check-ins are private — classmates only see how many people are going.
                </p>
              </section>

              <section aria-labelledby="calendar-feed" className="rounded-xl bg-sky-soft/60 p-5 ring-1 ring-sky/30">
                <h2 id="calendar-feed" className="font-display text-lg font-semibold">
                  Never miss a Tuesday
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Subscribe to the club calendar in Apple Calendar or Outlook — cancellations update on their own. For Google Calendar, add it
                  &ldquo;From URL&rdquo; with the link below.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <a href={`webcal://${displayOrigin(origin)}/calendar.ics`}>
                      <CalendarSync aria-hidden data-icon="inline-start" />
                      Subscribe
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href="/calendar.ics" download>
                      <Download aria-hidden data-icon="inline-start" />
                      Download .ics
                    </a>
                  </Button>
                  <CopyButton value={feedUrl} label="Copy link" toastMessage="Calendar link copied." />
                </div>
                <p className="mt-3 text-xs text-muted-foreground">The public calendar lists dates and times only — agendas and minutes stay here.</p>
              </section>
            </aside>
          </div>
        </>
      )}
    </>
  );
}
