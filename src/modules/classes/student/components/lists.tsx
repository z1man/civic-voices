import Link from "next/link";
import { CalendarClock, ExternalLink, FileText } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { DateTile } from "@/components/shared/date-tile";
import { formatTimeRange } from "@/lib/dates";
import { plural, urlHost } from "@/lib/text";
import { formatClub } from "@/lib/time";
import type { Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { ASSIGNMENT_KIND_META, MATERIAL_META } from "../../constants";
import type { AssignmentSummary, MaterialSummary, SessionSummary } from "../queries";
import { assignmentHref, resultLabel, sessionHref } from "../service";
import { DOT } from "./bits";
import { AttendancePill, PhasePill, WorkStatePill } from "./pills";
import { DueText } from "./todo-list";

/** Sessions of one class as rows: date, title, time and place, the student's own attendance. */
export function SessionList({ sessions, tone, label }: { sessions: SessionSummary[]; tone: Tone; label: string }) {
  return (
    <DataList aria-label={label}>
      {sessions.map((session) => {
        const cancelled = session.phase === "cancelled";
        const over = cancelled || session.phase === "ended";
        return (
          <DataListItem
            key={session.id}
            href={sessionHref(session.classId, session.id)}
            leading={<DateTile date={session.startsAt} size="sm" tone={tone} muted={over} />}
            title={<span className={cn(cancelled && "text-muted-foreground line-through")}>{session.title}</span>}
            description={
              <>
                {/* Wider screens have the pill. */}
                {cancelled && <span className="font-medium text-coral-ink sm:hidden">Cancelled{DOT}</span>}
                {cancelled && session.cancelReason
                  ? session.cancelReason
                  : [formatTimeRange(session.startsAt, session.endsAt), session.place, session.roomHost && "Online"].filter(Boolean).join(DOT)}
              </>
            }
            meta={
              session.attendance || session.hasRecap ? (
                <>
                  {session.attendance && <AttendancePill status={session.attendance} />}
                  {session.hasRecap && (
                    <span className="inline-flex items-center gap-1">
                      <FileText aria-hidden className="size-3.5" />
                      Recap
                    </span>
                  )}
                </>
              ) : undefined
            }
            trailing={session.phase === "ended" ? undefined : <PhasePill session={session} className="max-sm:hidden" />}
          />
        );
      })}
    </DataList>
  );
}

/**
 * Assignments as rows: what kind, when it is due, and where the student stands. `grouped` lists sit under a heading
 * that names the state, so rows only add what it doesn't say: missing, started, late, or the score.
 */
export function AssignmentList({
  assignments,
  now,
  label,
  grouped = false,
}: {
  assignments: AssignmentSummary[];
  now: Date;
  label: string;
  grouped?: boolean;
}) {
  return (
    <DataList aria-label={label}>
      {assignments.map((assignment) => {
        const { kind, points, state, submittedAt, returnedAt } = assignment;
        const meta = ASSIGNMENT_KIND_META[kind];
        const done = state === "turned_in" || state === "late";
        const obvious = grouped && (state === "todo" || state === "turned_in" || state === "closed");
        const trailing =
          !state || obvious ? undefined : grouped && state === "returned" ? (
            <span className="text-sm font-semibold whitespace-nowrap tabular-nums">{resultLabel(assignment.score, points)}</span>
          ) : (
            <WorkStatePill state={state} />
          );
        return (
          <DataListItem
            key={assignment.id}
            href={assignmentHref(assignment.classId, assignment.id)}
            emoji={meta.emoji}
            tone={meta.tone}
            title={assignment.title}
            description={
              <>
                {returnedAt ? (
                  `Returned ${formatClub(returnedAt, "EEE, MMM d")}`
                ) : done && submittedAt ? (
                  `Turned in ${formatClub(submittedAt, "EEE, MMM d")}`
                ) : (
                  <DueText dueAt={assignment.dueAt} now={now} missing={state === "missing"} />
                )}
                {grouped && state === "returned"
                  ? null
                  : `${DOT}${state === "returned" || points === null ? resultLabel(assignment.score, points) : plural(points, "point")}`}
              </>
            }
            trailing={trailing}
          />
        );
      })}
    </DataList>
  );
}

const ROW_LINK =
  "outline-none after:absolute after:inset-0 group-hover/row:underline group-hover/row:decoration-foreground/30 group-hover/row:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset";

/** Materials as rows. Links to other sites open in a new tab and name the site. */
export function MaterialList({ materials, label }: { materials: MaterialSummary[]; label: string }) {
  return (
    <DataList aria-label={label}>
      {materials.map((material) => {
        const meta = MATERIAL_META[material.kind];
        const { href, host } = material;
        const title = !href ? (
          <span className="text-muted-foreground">{material.title}</span>
        ) : host ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={ROW_LINK}>
            {material.title}
            <span className="sr-only"> (opens {urlHost(href)} in a new tab)</span>
          </a>
        ) : (
          <Link href={href} className={ROW_LINK}>
            {material.title}
          </Link>
        );
        return (
          <DataListItem
            key={material.id}
            className={href ? "hover:bg-muted/50" : undefined}
            emoji={meta.emoji}
            tone={meta.tone}
            title={title}
            description={material.description || undefined}
            trailing={
              <span className="flex max-w-40 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span className="truncate">{!href ? "Not available" : (host ?? meta.label)}</span>
                {host && <ExternalLink aria-hidden className="size-3.5 shrink-0" />}
              </span>
            }
          />
        );
      })}
    </DataList>
  );
}

/** "From the session on Tue, Jan 5": where a handout or assignment belongs. */
export function SessionTag({ classId, session }: { classId: string; session: { id: string; title: string; startsAt: Date } }) {
  return (
    <Link
      href={sessionHref(classId, session.id)}
      className="inline-flex items-start gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0" />
      {session.title}, {formatClub(session.startsAt, "EEE, MMM d")}
    </Link>
  );
}
