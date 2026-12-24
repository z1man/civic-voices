import type { Metadata } from "next";
import { cache, Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, FileClock, FileX2, ShieldAlert } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { UserAvatar } from "@/components/shared/user-avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { formatDay } from "@/lib/dates";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import { safeHttpsUrl, urlHost } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { GradingWorkspace } from "@/modules/classes/staff/components/grading";
import { Pill, WorkPill } from "@/modules/classes/staff/components/pills";
import { isGradeCurrent } from "@/modules/classes/staff/logic";
import { isId, managedClass } from "@/modules/classes/staff/page-data";
import { getGrading, type GradingView } from "@/modules/classes/staff/queries";

type Props = PageProps<"/admin/classes/[classId]/assignments/[assignmentId]/grade/[userId]">;

const grading = cache(async (classId: string, assignmentId: string, userId: string) => {
  const { viewer } = await managedClass(classId);
  return isId(assignmentId) ? getGrading(viewer, classId, assignmentId, userId) : null;
});

async function load(params: Props["params"]): Promise<GradingView | null> {
  const { classId, assignmentId, userId } = await params;
  return grading(classId, assignmentId, userId);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = await load(params);
  return { title: view ? `${view.student.displayName} · ${view.assignment.title}` : "Grade work" };
}

const moment = (date: Date) => `${formatDay(date)} at ${formatClub(date, "h:mm a")}`;

function Empty({ icon: Icon, title, children }: { icon: typeof FileX2; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border bg-card/40 px-6 py-12 text-center">
      <span aria-hidden className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-6" strokeWidth={1.5} />
      </span>
      <h2 className="mt-4 font-display text-lg font-semibold">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

/** Why there is nothing to read yet, and what the teacher can do about it. */
function whyEmpty({ klass, assignment, state, missing }: GradingView): string {
  if (klass.status === "archived") return "This class is archived, so nothing more can be turned in.";
  if (assignment.status === "closed") return "This assignment is closed, so nothing more can be turned in. Reopen it to give more time.";
  if (missing && !assignment.allowLate) return "The due date has passed, and late work isn't accepted. To give more time, change the due date.";
  if (state === "taken_back") {
    return missing
      ? "They're changing it, and the due date has passed. Late work is accepted, so you can grade it once it's turned in again."
      : "They're changing it. You can read and grade it once it's turned in again.";
  }
  if (missing) return "The due date has passed. Late work is accepted, and appears here when it's turned in.";
  return state === "draft" ? "They've started, but a draft stays private until it's turned in." : "The work appears here as soon as it's turned in.";
}

function Work({ view }: { view: GradingView }) {
  const { work, student, state } = view;
  if (!work) {
    const takenBack = state === "taken_back";
    return (
      <Empty icon={takenBack ? FileClock : FileX2} title={takenBack ? `${student.displayName} took this back` : "Nothing turned in"}>
        {whyEmpty(view)}
      </Empty>
    );
  }
  if (!work.content) {
    return (
      <Empty icon={FileClock} title={`${student.displayName} is revising this`}>
        You returned it on {moment(work.returnedAt ?? work.submittedAt)}. The new version stays private until it&apos;s turned in again.
      </Empty>
    );
  }
  const { body, linkUrl, flags } = work.content;
  const link = safeHttpsUrl(linkUrl ?? "");
  return (
    <article aria-label={`Work by ${student.displayName}`} className="rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border/70 px-5 py-3.5 text-sm sm:px-6">
        <span className="font-medium">{work.attempt > 1 ? `Version ${work.attempt}` : "Turned in"}</span>
        <span className="text-muted-foreground">{moment(work.submittedAt)}</span>
        {work.late && <Pill tone="sun">Late</Pill>}
      </header>
      {flags.length > 0 && (
        <div role="note" className="flex items-start gap-3 border-b border-sun/40 bg-sun-soft px-5 py-3 text-sm sm:px-6">
          <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
          <p>
            <span className="font-semibold">Our filter noticed: {flags.map((flag) => TEXT_FLAG_LABELS[flag as TextFlag] ?? flag).join(", ")}.</span> Only this class&apos;s
            teachers can read the work. If something here worries you, talk to the advisor.
          </p>
        </div>
      )}
      <div className="space-y-5 px-5 py-5 sm:px-6 sm:py-6">
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm font-medium ring-1 ring-foreground/10 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="min-w-0">
              Open the linked work
              <span className="block truncate text-xs font-normal text-muted-foreground">{urlHost(link)}, in a new tab</span>
            </span>
            <ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </a>
        )}
        {body.trim() ? <Markdown source={body} /> : <p className="text-sm text-muted-foreground">No text, only the link.</p>}
      </div>
    </article>
  );
}

export default async function GradePage({ params }: Props) {
  const view = await load(params);
  if (!view) notFound();
  const { klass, assignment, student, state, missing, work } = view;
  const assignmentHref = `/admin/classes/${klass.id}/assignments/${assignment.id}`;
  const crumbs = [
    { label: "Classes", href: "/admin/classes" },
    { label: klass.title, href: `/admin/classes/${klass.id}` },
    { label: assignment.title, href: assignmentHref },
  ];
  return (
    <GradingWorkspace
      // A fresh form for every student.
      key={student.userId}
      classId={klass.id}
      assignmentId={assignment.id}
      points={assignment.points}
      student={{ userId: student.userId, displayName: student.displayName }}
      work={
        work && {
          attempt: work.attempt,
          returned: work.status === "returned",
          gradedAt: work.gradedAt?.toISOString() ?? null,
          score: work.score,
          feedback: work.feedback,
          fromEarlierVersion: work.status === "submitted" && work.gradedAt !== null && !isGradeCurrent(work),
        }
      }
      queue={view.queue}
      previous={view.previous}
      next={view.next}
      nextWaiting={view.nextWaiting}
      waitingLeft={view.waitingLeft}
      breadcrumb={
        <Breadcrumb>
          <BreadcrumbList>
            {crumbs.map((crumb) => (
              <Fragment key={crumb.href}>
                {/* One line where space is short: the first level is also in the sidebar. */}
                <BreadcrumbItem className="min-w-0 @max-2xl:first:hidden">
                  <BreadcrumbLink asChild>
                    <Link href={crumb.href} className="max-w-[7.75rem] truncate @md:max-w-[10.5rem] @2xl:max-w-[18rem]">
                      {crumb.label}
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="@max-2xl:nth-2:hidden" />
              </Fragment>
            ))}
            <BreadcrumbItem>
              <BreadcrumbPage>Grade</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      }
      header={
        <div className="flex min-w-0 items-center gap-3.5">
          <UserAvatar avatar={student.avatar} size="md" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="font-display text-2xl leading-tight font-semibold tracking-tight">{student.displayName}</h1>
              <WorkPill state={state} missing={missing} />
            </div>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              @{student.username} · {assignment.title}
            </p>
          </div>
        </div>
      }
    >
      <div className="grid gap-5">
        <Work view={view} />
        {assignment.instructions && (
          <details className="group rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
            <summary className="cursor-pointer rounded-xl px-5 py-3.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-6">Assignment instructions</summary>
            <div className="border-t border-border/70 px-5 py-4 sm:px-6">
              <Markdown source={assignment.instructions} size="sm" />
            </div>
          </details>
        )}
        {work?.gradedAt && work.gradedBy && (
          <p className="px-1 text-xs text-muted-foreground">
            Last graded by {work.gradedBy} on {moment(work.gradedAt)}
            {work.returnedAt ? `, returned on ${moment(work.returnedAt)}` : ", not returned yet"}.
          </p>
        )}
      </div>
    </GradingWorkspace>
  );
}
