import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarPlus, CalendarX2, CircleCheck, Clock3, MapPin, Settings2, Sparkles, Ticket } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { RefreshEvery } from "@/components/shared/refresh-every";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { clubDateTime, formatClub } from "@/lib/time";
import { DEFAULT_MEETING_TITLE } from "@/modules/meetings/constants";
import { Countdown } from "@/modules/meetings/components/countdown";
import { AttendedPill, CheckInOpenPill, PhasePill, RsvpPill, SpecialPill } from "@/modules/meetings/components/meeting-pills";
import { RsvpButtons } from "@/modules/meetings/components/rsvp-buttons";
import { getMeetingForMember } from "@/modules/meetings/queries";
import { countdownLabel, formatMeetingDate, formatTimeRange, isCheckInOpen, isDateKey, meetingPhase } from "@/modules/meetings/service";

export async function generateMetadata({ params }: PageProps<"/meetings/[date]">): Promise<Metadata> {
  const { date } = await params;
  return { title: isDateKey(date) ? `Meeting · ${formatMeetingDate(clubDateTime(date, "12:00"), "short")}` : "Meeting" };
}

export default async function MeetingPage({ params }: PageProps<"/meetings/[date]">) {
  const [user, { date }] = await Promise.all([requireUser(), params]);
  const now = new Date();
  const meeting = await getMeetingForMember(user, date);
  if (!meeting) notFound();

  const phase = meetingPhase(meeting, now);
  const cancelled = phase === "cancelled";
  const ended = phase === "ended";
  const canAttend = can(user, "rewards.earn");
  const checkInOpen = isCheckInOpen(meeting, now);
  const dateLong = formatMeetingDate(meeting.startsAt, "long");
  const timeRange = formatTimeRange(meeting.startsAt, meeting.endsAt);

  return (
    <>
      <PageHeader
        size="compact"
        breadcrumb={[{ label: "Meetings", href: "/meetings" }, { label: formatMeetingDate(meeting.startsAt, "short") }]}
        eyebrow={meeting.kind === "special" ? "Special meeting" : meeting.number ? `Meeting ${meeting.number} of ${meeting.total}` : "Club meeting"}
        title={dateLong}
        description={`${meeting.title === DEFAULT_MEETING_TITLE ? "Weekly club meeting" : meeting.title} · ${timeRange}`}
        emoji="calendar"
        tone="coral"
        actions={
          <>
            {can(user, "meetings.manage") && (
              <Button asChild variant="outline">
                <Link href={`/admin/meetings/${meeting.date}`}>
                  <Settings2 aria-hidden data-icon="inline-start" />
                  Manage
                </Link>
              </Button>
            )}
            {!cancelled && !ended && (
              <Button asChild variant="outline">
                <a href={`/calendar.ics?date=${meeting.date}`} download>
                  <CalendarPlus aria-hidden data-icon="inline-start" />
                  Add to calendar
                </a>
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <PhasePill phase={phase} label={countdownLabel(meeting, now)} />
          {meeting.kind === "special" && <SpecialPill />}
          {checkInOpen && <CheckInOpenPill />}
          {!cancelled && !ended && meeting.myRsvp && <RsvpPill response={meeting.myRsvp} />}
          {(ended || phase === "live") && !cancelled && canAttend && <AttendedPill attended={meeting.attended} />}
        </div>
      </PageHeader>

      {cancelled && (
        <div role="note" className="mb-8 flex items-start gap-3 rounded-xl bg-coral-soft px-4 py-4 ring-1 ring-coral/30 sm:px-5">
          <CalendarX2 aria-hidden className="mt-0.5 size-5 shrink-0 text-coral-ink" />
          <div>
            <p className="font-semibold">This meeting is cancelled.</p>
            {meeting.cancelReason && <p className="mt-0.5 text-sm text-muted-foreground">{meeting.cancelReason}</p>}
          </div>
        </div>
      )}

      {/* "Check in now" appears by itself when a leader opens check-in. */}
      {canAttend && !meeting.attended && !checkInOpen && (phase === "today" || phase === "live") && (
        <RefreshEvery seconds={20} start={meeting.startsAt.toISOString()} end={meeting.endsAt.toISOString()} />
      )}
      {checkInOpen && canAttend && !meeting.attended && meeting.checkInClosesAt && (
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-xl bg-sun-soft px-4 py-4 ring-1 ring-sun/50 sm:px-5">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-sun-strong text-on-sun">
            <Ticket className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Check-in is open</p>
            <p className="text-sm text-muted-foreground">
              Enter the code on the screen. Closes in{" "}
              <Countdown to={meeting.checkInClosesAt.toISOString()} serverNow={now.getTime()} format="clock" refreshOnEnd className="font-medium text-foreground" />.
            </p>
          </div>
          <Button asChild size="lg" className="h-11 px-5">
            <Link href="/meetings/check-in">
              Check in now
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      )}

      {meeting.myAttendance && (
        <p className="mb-8 flex items-center gap-2 rounded-xl bg-leaf-soft px-4 py-3.5 font-medium text-leaf-ink ring-1 ring-leaf/30 sm:px-5">
          <CircleCheck aria-hidden className="size-5 shrink-0" />
          {meeting.myAttendance.method === "code"
            ? `You checked in at ${formatClub(meeting.myAttendance.checkedInAt, "h:mm a")} — thanks for coming!`
            : "A club leader marked you present — thanks for coming!"}
        </p>
      )}

      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-12">
        <div className="min-w-0 space-y-10 lg:col-span-8">
          <Section id="agenda" title="Agenda">
            {meeting.agenda.trim() ? (
              <article className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
                <Markdown source={meeting.agenda} />
              </article>
            ) : (
              <EmptyState
                size="sm"
                level={3}
                emoji="clipboard"
                tone="coral"
                title={cancelled ? "No agenda — this meeting is cancelled" : "The agenda isn't posted yet"}
                description={cancelled ? undefined : "Leaders usually share it a few days before the meeting."}
              />
            )}
          </Section>

          <Section id="minutes" title="Minutes">
            {meeting.minutes.trim() ? (
              <article className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
                <Markdown source={meeting.minutes} />
              </article>
            ) : (
              <EmptyState
                size="sm"
                level={3}
                emoji="memo"
                tone="sun"
                title={ended ? "Minutes are on the way" : "Minutes come after the meeting"}
                description={
                  ended ? "A leader will post a short recap soon." : "A short recap of what we did and decided is posted after each meeting."
                }
              />
            )}
          </Section>
        </div>

        <aside aria-label="Meeting details" className="min-w-0 space-y-6 lg:col-span-4">
          <section aria-labelledby="details-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
            <h2 id="details-title" className="font-display text-lg font-semibold">
              Details
            </h2>
            <dl className="mt-3 grid gap-3 text-sm">
              <div className="flex gap-3">
                <dt>
                  <Clock3 aria-hidden className="mt-0.5 size-4 text-coral-ink" />
                  <span className="sr-only">When</span>
                </dt>
                <dd>
                  <span className="block font-medium">{dateLong}</span>
                  <span className="text-muted-foreground">{timeRange} · Pacific time</span>
                </dd>
              </div>
              <div className="flex gap-3">
                <dt>
                  <MapPin aria-hidden className="mt-0.5 size-4 text-coral-ink" />
                  <span className="sr-only">Where</span>
                </dt>
                <dd className="font-medium">{meeting.location}</dd>
              </div>
              {meeting.kind === "special" && (
                <div className="flex gap-3">
                  <dt>
                    <Sparkles aria-hidden className="mt-0.5 size-4 text-grape-ink" />
                    <span className="sr-only">Type</span>
                  </dt>
                  <dd className="font-medium">Special meeting</dd>
                </div>
              )}
            </dl>
          </section>

          {!cancelled && !ended && !meeting.attended && (
            <section aria-label="Your RSVP" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
              <RsvpButtons
                meetingId={meeting.id}
                initialResponse={meeting.myRsvp}
                initialGoing={meeting.goingCount}
                disabledReason={canAttend ? null : "Guests can follow along — RSVPs are for club members."}
              />
            </section>
          )}

          {ended && !cancelled && canAttend && !meeting.attended && (
            <p className="rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
              Were you there but didn&apos;t check in? Ask a club leader — they can mark you present.
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
