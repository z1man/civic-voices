import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarX2, Clock, MapPin, Video } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { RefreshAt } from "@/components/shared/refresh-at";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { clubTimeOfDay, formatDay, formatTimeRange, startsLabel } from "@/lib/dates";
import { urlHost } from "@/lib/text";
import { clubDayKey, formatClub } from "@/lib/time";
import { MATERIAL_META } from "@/modules/classes/constants";
import { AttendanceRoster } from "@/modules/classes/staff/components/attendance-roster";
import { CARD } from "@/modules/classes/staff/components/overview-panels";
import { AssignmentStatusPill, SessionPill } from "@/modules/classes/staff/components/pills";
import { SessionDetailsForm, SessionNotesForm, SessionStatusControls } from "@/modules/classes/staff/components/session-forms";
import { attendanceOpensAt, canTakeAttendance, staffRefreshAt } from "@/modules/classes/staff/logic";
import { isId, managedClass } from "@/modules/classes/staff/page-data";
import { getSession } from "@/modules/classes/staff/queries";
import { dueText, sessionPhase } from "@/modules/classes/service";

type Props = PageProps<"/admin/classes/[classId]/sessions/[sessionId]">;

const load = cache(async (classId: string, sessionId: string) => {
  const { viewer } = await managedClass(classId);
  return isId(sessionId) ? getSession(viewer, classId, sessionId) : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { classId, sessionId } = await params;
  const detail = await load(classId, sessionId);
  return { title: detail ? `${detail.session.title} · ${detail.klass.title}` : "Session" };
}

export default async function SessionPage({ params }: Props) {
  const { classId, sessionId } = await params;
  const [{ readOnly }, detail] = await Promise.all([managedClass(classId), load(classId, sessionId)]);
  if (!detail) notFound();
  const { klass, session, roster, materials, assignments } = detail;
  const now = new Date();
  const phase = sessionPhase(session, now);
  const cancelled = phase === "cancelled";
  const ended = session.endsAt.getTime() <= now.getTime();
  const started = session.startsAt.getTime() <= now.getTime();
  const open = canTakeAttendance(session, now);
  const enrolled = roster.filter((row) => row.enrolled);
  const base = `/admin/classes/${klass.id}`;

  const attendance = (
    <Section
      key="attendance"
      id="attendance"
      title="Attendance"
      level={3}
      description={open && enrolled.length > 0 ? "Each student sees only their own record." : undefined}
    >
      {roster.length === 0 ? (
        <EmptyState
          size="sm"
          level={3}
          emoji="raising-hands"
          tone="grape"
          title="No students yet"
          description="Add students first; then you can take attendance here."
          action={
            <Button asChild variant="outline">
              <Link href={`${base}/people`}>Go to People</Link>
            </Button>
          }
        />
      ) : open || roster.some((row) => row.status) ? (
        <AttendanceRoster
          classId={klass.id}
          sessionId={session.id}
          canMark={open && !readOnly}
          rows={roster.map(({ userId, username, displayName, avatar, role, active, enrolled: inClass, status }) => ({
            userId,
            username,
            displayName,
            avatar,
            role,
            active,
            enrolled: inClass,
            status,
          }))}
        />
      ) : (
        <p className={`${CARD} flex items-start gap-3 text-sm`}>
          <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span>
            {cancelled ? (
              "There's no attendance for a cancelled session."
            ) : (
              <>
                Attendance opens {formatDay(attendanceOpensAt(session), "long")} at {formatClub(attendanceOpensAt(session), "h:mm a")}, 30 minutes before the start.
                <span className="block text-muted-foreground">You can correct it any time after that.</span>
              </>
            )}
          </span>
        </p>
      )}
    </Section>
  );
  const notes = (field: "plan" | "recap") => (
    <Section key={field} id={field} title={field === "plan" ? "Plan" : "Recap"} level={3}>
      <SessionNotesForm classId={klass.id} sessionId={session.id} field={field} initial={session[field]} disabled={readOnly} />
    </Section>
  );

  return (
    <>
      {/* Attendance and the recap appear by themselves on a page that was opened early. */}
      <RefreshAt at={staffRefreshAt(session, now)?.toISOString() ?? null} />
      <div className="mb-6 space-y-3">
        <Link
          href={ended ? `${base}/sessions?view=past` : `${base}/sessions`}
          className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeft aria-hidden className="size-4" />
          All sessions
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{session.title}</h2>
          <SessionPill phase={phase} label={phase === "upcoming" ? startsLabel(session.startsAt, session.endsAt, now) : undefined} />
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          <span>
            {formatDay(session.startsAt, "full")}, {formatTimeRange(session.startsAt, session.endsAt)}
          </span>
          {detail.place && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin aria-hidden className="size-4" />
              {detail.place}
            </span>
          )}
          {detail.room && (
            <a
              href={detail.room}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Video aria-hidden className="size-4" />
              Online room at {urlHost(detail.room)}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
          <Link href={`/classes/${klass.id}/sessions/${session.id}`} className="rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
            See it as a student
          </Link>
        </p>
      </div>
      {cancelled && (
        <div role="note" className="mb-6 flex items-start gap-3 rounded-xl bg-coral-soft px-4 py-3 text-sm ring-1 ring-coral/30">
          <CalendarX2 aria-hidden className="mt-0.5 size-4 shrink-0 text-coral-ink" />
          <p>
            <span className="font-semibold">This session is cancelled.</span> {session.cancelReason}
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-8 @4xl:grid-cols-12">
        <div className="min-w-0 space-y-8 @4xl:col-span-8">
          {/* What the teacher needs at this moment comes first. A recap makes sense once the session has started. */}
          {ended && !cancelled ? [attendance, notes("recap"), notes("plan")] : open ? [attendance, notes("plan"), started && notes("recap")] : [notes("plan"), attendance, session.recap && notes("recap")]}
        </div>
        <div className="min-w-0 space-y-5 @4xl:col-span-4">

          <section aria-labelledby="details-title" className={CARD}>
            <h3 id="details-title" className="mb-4 font-display text-lg font-semibold">
              Details
            </h3>
            <SessionDetailsForm
              classId={klass.id}
              readOnly={readOnly}
              draft={klass.status === "draft"}
              usual={{ place: klass.location, room: klass.onlineUrl }}
              session={{
                id: session.id,
                title: session.title,
                date: clubDayKey(session.startsAt),
                startTime: clubTimeOfDay(session.startsAt),
                endTime: clubTimeOfDay(session.endsAt),
                location: session.location,
                onlineUrl: session.onlineUrl,
              }}
            />
          </section>
          <section aria-labelledby="linked-title" className={CARD}>
            <h3 id="linked-title" className="font-display text-lg font-semibold">
              For this session
            </h3>
            {materials.length + assignments.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Nothing is attached. Choose this session when you add a material or an assignment.</p>
            ) : (
              <ul className="mt-3 grid gap-2.5 text-sm">
                {materials.map((material) => (
                  <li key={material.id} className="flex items-baseline justify-between gap-3">
                    <Link href={`${base}/materials/${material.id}`} className="min-w-0 font-medium underline-offset-4 hover:underline">
                      {material.title}
                    </Link>
                    <span className="shrink-0 text-xs text-muted-foreground">{MATERIAL_META[material.kind].label}</span>
                  </li>
                ))}
                {assignments.map((assignment) => (
                  <li key={assignment.id} className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <Link href={`${base}/assignments/${assignment.id}`} className="font-medium underline-offset-4 hover:underline">
                        {assignment.title}
                      </Link>
                      {assignment.dueAt && <span className="block text-xs text-muted-foreground">{dueText(assignment.dueAt, now)}</span>}
                    </span>
                    <AssignmentStatusPill status={assignment.status} />
                  </li>
                ))}
              </ul>
            )}
            {!readOnly && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href={`${base}/materials/new?session=${session.id}`}>Add material</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href={`${base}/assignments/new?session=${session.id}`}>Add assignment</Link>
                </Button>
              </div>
            )}
          </section>
          {!readOnly && (
            <section aria-labelledby="status-title" className={CARD}>
              <h3 id="status-title" className="mb-3 font-display text-lg font-semibold">
                {cancelled ? "Restore or delete" : "Cancel or delete"}
              </h3>
              <SessionStatusControls
                classId={klass.id}
                sessionId={session.id}
                title={session.title}
                day={formatDay(session.startsAt)}
                cancelled={cancelled}
                ended={ended}
                draft={klass.status === "draft"}
                marks={roster.filter((row) => row.status).length}
                linked={materials.length + assignments.length}
              />
            </section>
          )}
        </div>
      </div>
    </>
  );
}
