import type { Metadata } from "next";
import { CalendarDays, FileText, NotebookText } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { DateTile } from "@/components/shared/date-tile";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { Section } from "@/components/shared/section";
import { addDays, clubTimeOfDay, formatDay, formatTimeRange, startsLabel } from "@/lib/dates";
import { plural, urlHost } from "@/lib/text";
import { clubDayKey } from "@/lib/time";
import { cn } from "@/lib/utils";
import { SessionPill } from "@/modules/classes/staff/components/pills";
import { AddSessionsDialog } from "@/modules/classes/staff/components/session-forms";
import type { SessionView } from "@/modules/classes/staff/constants";
import { parseSessionView } from "@/modules/classes/staff/logic";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getSessions, type SessionSummary } from "@/modules/classes/staff/queries";
import { sessionPhase } from "@/modules/classes/service";

export async function generateMetadata({ params }: PageProps<"/admin/classes/[classId]/sessions">): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `Sessions · ${klass.title}` };
}

function Attendance({ session, className }: { session: SessionSummary; className?: string }) {
  const { present, late, excused, absent } = session.marks;
  const marked = present + late + excused + absent;
  if (session.status === "cancelled") return null;
  return (
    <span className={cn("text-xs text-muted-foreground tabular-nums", className)}>
      {marked === 0 ? (
        <span className="font-semibold text-coral-ink">No attendance yet</span>
      ) : (
        <>
          <span className="font-semibold text-foreground">{present + late}</span> of {marked} there
        </>
      )}
    </span>
  );
}

export default async function SessionsPage({ params, searchParams }: PageProps<"/admin/classes/[classId]/sessions">) {
  const [{ classId }, query] = await Promise.all([params, searchParams]);
  const { viewer, readOnly } = await managedClass(classId);
  const { klass, sessions, students } = await getSessions(viewer, classId);
  const now = new Date();
  const view = parseSessionView(query.view);
  const base = `/admin/classes/${klass.id}/sessions`;
  const lists: Record<SessionView, SessionSummary[]> = {
    upcoming: sessions.filter((session) => session.endsAt.getTime() > now.getTime()),
    past: sessions.filter((session) => session.endsAt.getTime() <= now.getTime()).reverse(),
  };
  const shown = lists[view];
  const last = sessions.at(-1);
  const today = clubDayKey(now);
  const following = last ? addDays(clubDayKey(last.startsAt), 7) : today;
  const defaults = last
    ? { date: following < today ? today : following, startTime: clubTimeOfDay(last.startsAt), endTime: clubTimeOfDay(last.endsAt) }
    : { date: today, startTime: "16:30", endTime: "17:30" };

  return (
    <Section
      id="sessions"
      title="Sessions"
      description="Plans, online rooms, recaps, and attendance live on each session."
      // Always here, not in the empty state: the dialog has to survive the first session appearing.
      actions={
        !readOnly && (
          <AddSessionsDialog
            classId={klass.id}
            defaults={defaults}
            usual={{ place: klass.location, room: klass.onlineUrl }}
            existingTitles={sessions.map((session) => session.title)}
          />
        )
      }
    >
      {sessions.length === 0 ? (
        <EmptyState
          emoji="calendar"
          tone="grape"
          level={3}
          title="No sessions yet"
          description="Add the first one, or a whole series at once if the class meets at the same time every week."
        />
      ) : (
        <>
          <FilterChips
            label="Which sessions"
            className="mb-4"
            chips={[
              { label: "Upcoming", href: base, active: view === "upcoming", count: lists.upcoming.length },
              { label: "Past", href: `${base}?view=past`, active: view === "past", count: lists.past.length },
            ]}
          />
          {shown.length === 0 ? (
            <EmptyState
              size="sm"
              level={3}
              icon={CalendarDays}
              tone="grape"
              title={view === "upcoming" ? "Nothing coming up" : "No past sessions"}
              description={view === "upcoming" ? "Add the next session, so students can plan for it." : "Sessions move here once they end, with their attendance and recap."}
            />
          ) : (
            <DataList>
              {shown.map((session) => {
                const phase = sessionPhase(session, now);
                const cancelled = phase === "cancelled";
                const attendance = (phase === "ended" || phase === "live") && students > 0;
                const where = [session.place, session.room ? `online at ${urlHost(session.room)}` : null].filter(Boolean).join(" · ");
                return (
                  <DataListItem
                    key={session.id}
                    href={`${base}/${session.id}`}
                    leading={<DateTile date={session.startsAt} size="sm" tone={klass.tone} muted={cancelled || phase === "ended"} />}
                    title={<span className={cancelled ? "text-muted-foreground line-through decoration-coral/70" : undefined}>{session.title}</span>}
                    description={
                      cancelled && session.cancelReason
                        ? session.cancelReason
                        : `${formatDay(session.startsAt)}, ${formatTimeRange(session.startsAt, session.endsAt)}${where ? ` · ${where}` : ""}`
                    }
                    meta={
                      <>
                        {attendance && <Attendance session={session} className="mr-1.5 @xl:hidden" />}
                        {phase !== "ended" && <SessionPill phase={phase} label={phase === "upcoming" ? startsLabel(session.startsAt, session.endsAt, now) : undefined} />}
                        {session.hasPlan && phase !== "ended" && (
                          <span className="inline-flex items-center gap-1">
                            <NotebookText aria-hidden className="size-3.5" />
                            Plan
                          </span>
                        )}
                        {session.hasRecap && (
                          <span className="inline-flex items-center gap-1">
                            <NotebookText aria-hidden className="size-3.5" />
                            Recap
                          </span>
                        )}
                        {session.materials + session.assignments > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <FileText aria-hidden className="size-3.5" />
                            {[session.materials && plural(session.materials, "material"), session.assignments && plural(session.assignments, "assignment")].filter(Boolean).join(", ")}
                          </span>
                        )}
                      </>
                    }
                    trailing={attendance ? <Attendance session={session} className="@max-xl:hidden" /> : undefined}
                  />
                );
              })}
            </DataList>
          )}
        </>
      )}
    </Section>
  );
}
