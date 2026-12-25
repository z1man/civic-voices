import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarX2, UserCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { Section } from "@/components/shared/section";
import { CLUB } from "@/config/club";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Notice, PANEL } from "@/modules/classes/student/components/bits";
import { AssignmentList, MaterialList } from "@/modules/classes/student/components/lists";
import { AttendancePill } from "@/modules/classes/student/components/pills";
import { SessionHero } from "@/modules/classes/student/components/session-hero";
import { classPageTitle, openClassPage } from "@/modules/classes/student/page-context";
import { getClassSession, listClassSessions, type SessionDetail } from "@/modules/classes/student/queries";
import { sessionHref } from "@/modules/classes/student/service";

type Props = PageProps<"/classes/[classId]/sessions/[sessionId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sessionId } = await params;
  const title = await classPageTitle(params, async (user, classId) => (await listClassSessions(user, classId))?.find((session) => session.id === sessionId)?.title);
  return { title };
}

function Text({ source }: { source: string }) {
  return (
    <article className={`${PANEL} sm:p-6`}>
      <Markdown source={source} />
    </article>
  );
}

function Neighbor({ classId, session, forward = false }: { classId: string; session: SessionDetail["next"]; forward?: boolean }) {
  if (!session) return <span />;
  return (
    <Link
      href={sessionHref(classId, session.id)}
      className={cn(
        "group flex min-w-0 items-center gap-2.5 rounded-lg p-2 -m-2 text-sm outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
        forward && "text-right",
      )}
    >
      {!forward && <ArrowLeft aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{forward ? "Next session" : "Previous session"}</span>
        <span className="block truncate font-medium">{session.title}</span>
      </span>
      {forward && <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
    </Link>
  );
}

export default async function ClassSessionPage({ params }: Props) {
  const { user, classId, view, student, now } = await openClassPage(params);
  const { sessionId } = await params;
  const session = await getClassSession(user, classId, sessionId, now);
  if (!session) notFound();
  const { phase, plan, recap, materials, assignments, attendance, number, total, previous, next } = session;
  const ended = phase === "ended";
  const cancelled = phase === "cancelled";

  const planSection = (plan.trim() || !cancelled) && (
    <Section key="plan" id="plan" title={ended ? "What was planned" : "The plan"}>
      {plan.trim() ? (
        <Text source={plan} />
      ) : (
        <EmptyState
          size="sm"
          level={3}
          emoji="spiral-notepad"
          tone={view.klass.tone}
          title={ended ? "No plan was posted" : "The plan isn't posted yet"}
          description={ended ? undefined : "Your teacher can add it any time before class."}
        />
      )}
    </Section>
  );
  const recapSection = (ended || recap.trim()) && !cancelled && (
    <Section key="recap" id="recap" title="Recap">
      {recap.trim() ? (
        <Text source={recap} />
      ) : (
        <EmptyState
          size="sm"
          level={3}
          emoji="memo"
          tone={view.klass.tone}
          title="No recap yet"
          description="If your teacher writes one, you'll find what happened and what to catch up on here."
        />
      )}
    </Section>
  );

  return (
    <div className="space-y-8">
      <SessionHero session={session} now={now} tone={view.klass.tone} level={1} eyebrow={number ? `Session ${number} of ${total}` : undefined} />

      {cancelled && (
        <Notice icon={CalendarX2} kind="stop" title="This session is cancelled">
          {session.cancelReason ?? "Your teacher cancelled it. The next one is on the Sessions tab."}
        </Notice>
      )}

      <div className="grid items-start gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-8">
          {ended ? [recapSection, planSection] : [planSection, recapSection]}
          {assignments.length > 0 && (
            <Section id="assignments" title={assignments.length === 1 ? "Assignment" : "Assignments"}>
              <AssignmentList assignments={assignments} now={now} label="Assignments from this session" />
            </Section>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          {student && !cancelled && (ended || attendance) && (
            <section aria-labelledby="attendance-title" className={PANEL}>
              <h2 id="attendance-title" className="flex items-center gap-2 font-display text-lg font-semibold">
                <UserCheck aria-hidden className="size-4.5 text-muted-foreground" />
                Your attendance
              </h2>
              <div className="mt-3 text-sm">
                {attendance ? <AttendancePill status={attendance} /> : <p className="text-muted-foreground">Your teacher hasn&apos;t marked it yet.</p>}
                <p className="mt-2 text-xs text-muted-foreground">Only you, your teachers, and {CLUB.advisor.name} can see this.</p>
              </div>
            </section>
          )}
          {materials.length > 0 && (
            <Section id="materials" title="Materials">
              <MaterialList materials={materials} label="Materials for this session" />
            </Section>
          )}
        </div>
      </div>

      {(previous || next) && (
        <nav aria-label={`Sessions around ${formatDay(session.startsAt)}`} className="grid grid-cols-2 items-center gap-6 border-t border-border/70 pt-5">
          <Neighbor classId={classId} session={previous} />
          <span className="flex min-w-0 justify-end">
            <Neighbor classId={classId} session={next} forward />
          </span>
        </nav>
      )}
    </div>
  );
}
