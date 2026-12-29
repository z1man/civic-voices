import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, CalendarX2, Download, Eye, PenLine } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { typedOrigin } from "@/lib/site-address";
import { clubDateTime, clubDayKey } from "@/lib/time";
import { NoAccess } from "@/modules/admin/components/no-access";
import { qrMatrix } from "@/modules/admin/qr";
import { AttendanceRoster, type RosterRow } from "@/modules/meetings/components/attendance-roster";
import { CheckInPanel } from "@/modules/meetings/components/check-in-panel";
import { MeetingStatusControls, ReminderButton } from "@/modules/meetings/components/meeting-actions";
import { MeetingDetailsForm, MeetingNotesForm } from "@/modules/meetings/components/meeting-editors";
import { CheckInOpenPill, PhasePill, SpecialPill } from "@/modules/meetings/components/meeting-pills";
import { siteOrigin } from "@/modules/meetings/origin";
import { placeForMembers } from "@/modules/meetings/place";
import { getMeetingForStaff } from "@/modules/meetings/queries";
import { clubTimeOfDay, countdownLabel, formatMeetingDate, formatTimeRange, isDateKey } from "@/modules/meetings/service";
import { ADMIN_NAV } from "@/modules/registry";

const nav = ADMIN_NAV.find((item) => item.href === "/admin/meetings")!;

export async function generateMetadata({ params }: PageProps<"/admin/meetings/[date]">): Promise<Metadata> {
  const { date } = await params;
  return { title: isDateKey(date) ? `Meeting · ${formatMeetingDate(clubDateTime(date, "12:00"), "short")}` : "Meeting" };
}

const CARD = "rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8";

export default async function AdminMeetingPage({ params }: PageProps<"/admin/meetings/[date]">) {
  const viewer = await requireUser();
  if (!can(viewer, "meetings.manage")) return <NoAccess item={nav} />;

  const { date } = await params;
  const now = new Date();
  const detail = await getMeetingForStaff(viewer, date, { now });
  if (!detail) notFound();

  const { meeting, phase, checkIn, counts, roster } = detail;
  const origin = await siteOrigin();
  const checkInUrl = checkIn.code ? `${origin}/meetings/check-in?code=${checkIn.code}` : null;
  const qr = checkInUrl ? qrMatrix(checkInUrl) : null;
  const dateLong = formatMeetingDate(meeting.startsAt, "long");
  const cancelled = meeting.status === "cancelled";
  const ended = phase === "ended";
  const isPastDay = clubDayKey(now) > meeting.date;
  const activeMembers = roster.filter((entry) => entry.active).length;

  const checkInBlocked = cancelled
    ? "This meeting is cancelled. Restore it to open check-in."
    : checkIn.canOpen
      ? null
      : isPastDay
        ? "This meeting's day has passed, so the code can't be reopened. You can still mark attendance by hand below."
        : `Check-in can open on ${dateLong}. To try it out today, add a special meeting for today.`;
  const markBlocked = cancelled
    ? "Attendance is closed for a cancelled meeting."
    : detail.canRecordAttendance
      ? null
      : `You can take attendance from ${dateLong} on.`;

  const rows: RosterRow[] = roster.map((entry) => ({
    userId: entry.userId,
    username: entry.username,
    displayName: entry.displayName,
    avatar: entry.avatar,
    role: entry.role,
    active: entry.active,
    rsvp: entry.rsvp,
    attendance: entry.attendance
      ? {
          method: entry.attendance.method,
          checkedInAt: entry.attendance.checkedInAt.toISOString(),
          markedBy: entry.attendance.markedBy?.displayName ?? null,
        }
      : null,
  }));

  return (
    <>
      <PageHeader
        size="compact"
        breadcrumb={[{ label: "Meetings", href: "/admin/meetings" }, { label: formatMeetingDate(meeting.startsAt, "short") }]}
        eyebrow={meeting.kind === "special" ? "Special meeting" : detail.number ? `Meeting ${detail.number} of ${detail.total}` : "Club meeting"}
        title={dateLong}
        description={`${meeting.title} · ${formatTimeRange(meeting.startsAt, meeting.endsAt)} · ${placeForMembers(meeting.location)}`}
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/meetings/${meeting.date}`}>
                <Eye aria-hidden data-icon="inline-start" />
                Member view
              </Link>
            </Button>
            <Button asChild variant="outline">
              <a href={`/admin/meetings/${meeting.date}/attendance.csv`} download>
                <Download aria-hidden data-icon="inline-start" />
                Attendance CSV
              </a>
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <PhasePill phase={phase} label={countdownLabel(meeting, now)} />
          {meeting.kind === "special" && <SpecialPill />}
          {checkIn.open && <CheckInOpenPill />}
          {detail.editedBy && meeting.editedAt && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <PenLine aria-hidden className="size-3.5" />
              Edited by {detail.editedBy.displayName} · <RelativeTime date={meeting.editedAt} />
            </span>
          )}
        </div>
      </PageHeader>

      {cancelled && (
        <div role="note" className="mb-8 flex items-start gap-3 rounded-xl bg-coral-soft px-4 py-4 ring-1 ring-coral/30 sm:px-5">
          <CalendarX2 aria-hidden className="mt-0.5 size-5 shrink-0 text-coral-ink" />
          <div>
            <p className="font-semibold">Cancelled</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{meeting.cancelReason ?? "No reason given."} Restore it from the panel on the right.</p>
          </div>
        </div>
      )}

      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-12">
        <div className="min-w-0 space-y-10 lg:col-span-8">
          <Section id="check-in" title="Check-in" description="Open a short window at the start of the meeting. Members enter the code or scan the QR.">
            <CheckInPanel
              meetingId={meeting.id}
              title={meeting.title}
              dateLabel={formatMeetingDate(meeting.startsAt, "short")}
              serverNow={now.getTime()}
              open={checkIn.open}
              code={checkIn.code}
              openedAt={checkIn.openedAt?.toISOString() ?? null}
              closesAt={checkIn.closesAt?.toISOString() ?? null}
              canOpen={checkIn.canOpen}
              blockedReason={checkInBlocked}
              cancelled={cancelled}
              present={counts.attended}
              active={activeMembers}
              typedUrl={`${typedOrigin(origin)}/meetings/check-in`}
              checkInUrl={checkInUrl}
              qr={qr}
            />
          </Section>

          <Section
            id="attendance"
            title="Attendance"
            description="RSVPs and check-ins are private to each member and the club team. Mark anyone present who couldn't use the code."
          >
            <AttendanceRoster meetingId={meeting.id} rows={rows} canMark={detail.canRecordAttendance} blockedReason={markBlocked} />
          </Section>

          <Section id="notes" title="Agenda & minutes" description="Members-only. The agenda shows before the meeting; post minutes after it.">
            <div className="grid gap-8">
              <MeetingNotesForm meetingId={meeting.id} field="agenda" initial={meeting.agenda} />
              <MeetingNotesForm meetingId={meeting.id} field="minutes" initial={meeting.minutes} />
            </div>
          </Section>
        </div>

        <aside aria-label="Meeting settings" className="min-w-0 space-y-6 lg:col-span-4">
          <section aria-labelledby="details-title" className={CARD}>
            <h2 id="details-title" className="mb-4 font-display text-lg font-semibold">
              Details
            </h2>
            <MeetingDetailsForm
              meetingId={meeting.id}
              title={meeting.title}
              startTime={clubTimeOfDay(meeting.startsAt)}
              endTime={clubTimeOfDay(meeting.endsAt)}
              location={meeting.location}
              dateLabel={dateLong}
            />
          </section>

          <section aria-labelledby="reminder-title" className={CARD}>
            <h2 id="reminder-title" className="font-display text-lg font-semibold">
              Reminder
            </h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">
              {counts.going} going · {counts.maybe} maybe · {counts.notGoing} can&apos;t make it
            </p>
            <ReminderButton
              meetingId={meeting.id}
              recipients={detail.reminderRecipients}
              sentAt={meeting.reminderSentAt?.toISOString() ?? null}
              blockedReason={cancelled ? "This meeting is cancelled." : ended ? "This meeting has ended." : null}
            />
          </section>

          <section aria-labelledby="share-title" className={CARD}>
            <h2 id="share-title" className="font-display text-lg font-semibold">
              Calendar &amp; export
            </h2>
            <div className="mt-4 grid gap-2">
              <Button asChild variant="outline" className="w-full justify-start">
                <a href={`/calendar.ics?date=${meeting.date}`} download>
                  <CalendarPlus aria-hidden data-icon="inline-start" />
                  Calendar file for this meeting
                </a>
              </Button>
              <Button asChild variant="outline" className="w-full justify-start">
                <a href={`/admin/meetings/${meeting.date}/attendance.csv`} download>
                  <Download aria-hidden data-icon="inline-start" />
                  Attendance CSV (no emails)
                </a>
              </Button>
            </div>
          </section>

          <section aria-labelledby="status-title" className={CARD}>
            <h2 id="status-title" className="font-display text-lg font-semibold">
              {cancelled ? "Restore" : meeting.kind === "special" ? "Cancel or delete" : "Cancel"}
            </h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">
              {cancelled
                ? "Put the meeting back on the schedule."
                : "Cancelled meetings stay on the schedule with your reason, and RSVP'd members are notified."}
            </p>
            <MeetingStatusControls
              meetingId={meeting.id}
              dateLabel={formatMeetingDate(meeting.startsAt, "short")}
              cancelled={cancelled}
              special={meeting.kind === "special"}
              rsvps={counts.going + counts.maybe + counts.notGoing}
              attended={counts.attended}
            />
          </section>
        </aside>
      </div>
    </>
  );
}
