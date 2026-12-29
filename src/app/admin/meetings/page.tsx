import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BellRing, CalendarCheck2, CalendarDays, CalendarX2, Rss, Users } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { clubDayKey, formatClub } from "@/lib/time";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { NoAccess } from "@/modules/admin/components/no-access";
import { placeForMembers } from "@/modules/meetings/place";
import { DEFAULT_MEETING_TITLE, MEETING_LIMITS, type AdminView } from "@/modules/meetings/constants";
import { DateTile } from "@/modules/meetings/components/date-tile";
import { CheckInOpenPill, PhasePill, SpecialPill } from "@/modules/meetings/components/meeting-pills";
import { MeetingsFlash } from "@/modules/meetings/components/meetings-flash";
import { SpecialMeetingDialog } from "@/modules/meetings/components/special-meeting-dialog";
import { getTermOverview, type StaffMeetingRow } from "@/modules/meetings/queries";
import { addDays, formatMeetingDate, formatTimeRange, groupByMonth, hasEnded, isCheckInOpen, meetingPhase, parseAdminView } from "@/modules/meetings/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Meetings" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/meetings")!;

const VIEWS: { view: AdminView; label: string }[] = [
  { view: "upcoming", label: "Upcoming" },
  { view: "past", label: "Past" },
  { view: "all", label: "All" },
];

const EMPTY: Record<AdminView, { title: string; description: string }> = {
  upcoming: { title: "No more meetings this term", description: "Add a special meeting, or add next term's dates to the club schedule." },
  past: { title: "No meetings have happened yet", description: "After the first meeting, attendance and minutes show up here." },
  all: { title: "No meetings yet", description: "The weekly meetings aren't set up yet. You can add a special meeting any time." },
};

function Counts({ meeting, now }: { meeting: StaffMeetingRow; now: Date }) {
  if (meeting.status === "cancelled") return null;
  const { going, maybe, attended } = meeting.counts;
  const started = now.getTime() >= meeting.startsAt.getTime() || attended > 0;
  return (
    <span className="flex flex-col items-end gap-0.5 text-right text-xs text-muted-foreground tabular-nums">
      <span>
        <span className="font-semibold text-foreground">{going}</span> going · {maybe} maybe
      </span>
      {started && (
        <span>
          <span className="font-semibold text-leaf-ink">{attended}</span> present
        </span>
      )}
    </span>
  );
}

export default async function AdminMeetingsPage({ searchParams }: PageProps<"/admin/meetings">) {
  const viewer = await requireUser();
  if (!can(viewer, "meetings.manage")) return <NoAccess item={nav} />;

  const query = await searchParams;
  const view = parseAdminView(query.view);
  const now = new Date();
  const today = clubDayKey(now);
  const { meetings, stats } = await getTermOverview(viewer, { now });

  const upcoming = meetings.filter((meeting) => !hasEnded(meeting, now));
  const past = meetings.filter((meeting) => hasEnded(meeting, now)).reverse();
  const rows = view === "upcoming" ? upcoming : view === "past" ? past : meetings;
  const next = upcoming.find((meeting) => meeting.status === "scheduled") ?? null;
  const todays = meetings.filter((meeting) => meeting.date === today && meeting.status === "scheduled");

  return (
    <>
      <MeetingsFlash />
      <PageHeader
        title="Meetings"
        description="Plan the term, open check-in, take attendance, and post agendas and minutes."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <>
            <Button asChild variant="outline" size="lg">
              <a href="/calendar.ics" download>
                <Rss aria-hidden data-icon="inline-start" />
                Calendar feed
              </a>
            </Button>
            <SpecialMeetingDialog today={today} minDate={addDays(today, -MEETING_LIMITS.pastDays)} maxDate={addDays(today, MEETING_LIMITS.futureDays)} />
          </>
        }
      />

      {todays.map((meeting) => {
        const phase = meetingPhase(meeting, now);
        const open = isCheckInOpen(meeting, now);
        return (
          <section
            key={meeting.id}
            aria-labelledby={`today-${meeting.id}`}
            className="relative mb-8 overflow-hidden rounded-2xl bg-midnight p-5 text-paper shadow-sm sm:p-6"
          >
            <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 text-paper opacity-20 [--pattern-color:currentColor]" />
            <div className="relative flex flex-wrap items-center justify-between gap-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-[0.14em] text-sun uppercase">
                  {phase === "live" ? "Happening now" : phase === "ended" ? "Earlier today" : "Today"}
                  {open ? " · Check-in open" : ""}
                </p>
                <h2 id={`today-${meeting.id}`} className="mt-1 font-display text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">
                  {meeting.title}
                </h2>
                <p className="mt-1 text-sm text-paper/80">
                  {formatTimeRange(meeting.startsAt, meeting.endsAt)} · {placeForMembers(meeting.location)} · {meeting.counts.going} going ·{" "}
                  {meeting.counts.attended} checked in
                </p>
              </div>
              <Button asChild size="lg" className="h-11 bg-sun px-5 text-midnight hover:bg-sun/90">
                <Link href={`/admin/meetings/${meeting.date}`}>
                  {open ? "Show the code" : phase === "ended" ? "Take attendance" : "Open check-in"}
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
            </div>
          </section>
        );
      })}

      <div className="mb-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Meetings held" value={stats.held} icon={CalendarCheck2} tone="coral" hint={`of ${stats.total} scheduled`} />
        <StatCard
          label="Average attendance"
          value={stats.averageAttendance ?? "—"}
          icon={Users}
          tone="leaf"
          hint={stats.averageAttendance === null ? `${stats.activeMembers} active members` : `per meeting · ${stats.activeMembers} active members`}
        />
        <StatCard
          label="Next meeting"
          value={next ? formatClub(next.startsAt, "MMM d") : "—"}
          icon={CalendarDays}
          tone="sky"
          href={next ? `/admin/meetings/${next.date}` : undefined}
          hint={next ? `${next.counts.going} going · ${next.counts.maybe} maybe` : "Nothing scheduled"}
        />
        <StatCard label="Cancelled" value={stats.cancelled} icon={CalendarX2} tone="ink" hint="Members see these as cancelled" />
      </div>

      <FilterChips
        label="Which meetings"
        className="mb-5"
        chips={VIEWS.map(({ view: option, label }) => ({
          label,
          href: option === "upcoming" ? "/admin/meetings" : `/admin/meetings?view=${option}`,
          active: view === option,
          count: option === "upcoming" ? upcoming.length : option === "past" ? past.length : meetings.length,
        }))}
      />

      {rows.length === 0 ? (
        <EmptyState icon={CalendarDays} tone="coral" {...EMPTY[view]} />
      ) : (
        <div className="space-y-8">
          {groupByMonth(rows).map((month) => (
            <section key={month.key} aria-labelledby={`admin-month-${month.key}`} className="space-y-3">
              <h2 id={`admin-month-${month.key}`} className="font-display text-lg font-semibold">
                {month.label}
              </h2>
              <DataList>
                {month.items.map((meeting) => {
                  const phase = meetingPhase(meeting, now);
                  const cancelled = phase === "cancelled";
                  const title = formatMeetingDate(meeting.startsAt, "long");
                  return (
                    <DataListItem
                      key={meeting.id}
                      href={`/admin/meetings/${meeting.date}`}
                      leading={<DateTile date={meeting.startsAt} size="sm" muted={cancelled || phase === "ended"} />}
                      title={
                        <span className={cancelled ? "text-muted-foreground line-through decoration-coral/70" : undefined}>
                          {meeting.title === DEFAULT_MEETING_TITLE ? title : `${title} · ${meeting.title}`}
                        </span>
                      }
                      description={
                        cancelled && meeting.cancelReason
                          ? meeting.cancelReason
                          : `${formatTimeRange(meeting.startsAt, meeting.endsAt)} · ${placeForMembers(meeting.location)}`
                      }
                      meta={
                        cancelled || phase === "today" || phase === "live" || meeting.kind === "special" || meeting.reminderSentAt ? (
                          <>
                            {(cancelled || phase === "today" || phase === "live") && <PhasePill phase={phase} />}
                            {isCheckInOpen(meeting, now) && <CheckInOpenPill />}
                            {meeting.kind === "special" && <SpecialPill />}
                            {meeting.reminderSentAt && (
                              <span className="inline-flex h-6 items-center gap-1 rounded-full bg-sky-soft px-2.5 text-xs font-semibold text-sky-ink">
                                <BellRing aria-hidden className="size-3.5" />
                                Reminder sent
                              </span>
                            )}
                          </>
                        ) : undefined
                      }
                      trailing={<Counts meeting={meeting} now={now} />}
                    />
                  );
                })}
              </DataList>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
