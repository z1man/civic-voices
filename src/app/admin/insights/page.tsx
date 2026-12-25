import type { Metadata } from "next";
import Link from "next/link";
import { Download, EyeOff } from "lucide-react";
import { BarChart } from "@/components/shared/bar-chart";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { NoAccess } from "@/modules/admin/components/no-access";
import { getInsights } from "@/modules/insights/queries";
import { durationLabel, parseRange, percent, periodFor, RANGE_LABELS, RANGES, total, weeklyAverage } from "@/modules/insights/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Insights" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/insights")!;

function Panel({ title, value, hint, children }: { title: string; value?: React.ReactNode; hint?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
      <h3 className="font-sans text-sm font-semibold tracking-normal text-muted-foreground">{title}</h3>
      {value !== undefined && <p className="mt-1 font-display text-3xl font-semibold tracking-tight tabular-nums">{value}</p>}
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      {children && <div className="mt-auto pt-7">{children}</div>}
    </div>
  );
}

/** Label + number rows (a definition list), for facts that don't need a chart. */
function Facts({ rows }: { rows: { label: string; value: React.ReactNode; hint?: string; href?: string }[] }) {
  return (
    <dl className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {rows.map((row) => (
        <div key={row.label} className="flex items-baseline justify-between gap-4 px-5 py-3.5">
          <dt className="min-w-0 text-[0.9375rem]">
            {row.href ? (
              <Link href={row.href} className="font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                {row.label}
              </Link>
            ) : (
              row.label
            )}
            {row.hint && <span className="block text-sm text-muted-foreground">{row.hint}</span>}
          </dt>
          <dd className="shrink-0 font-semibold tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const orDash = (value: number | null, suffix = "") => (value === null ? "—" : `${value}${suffix}`);

export default async function InsightsPage({ searchParams }: PageProps<"/admin/insights">) {
  const user = await requireUser();
  if (!can(user, "insights.view")) return <NoAccess item={nav} />;
  const range = parseRange((await searchParams).weeks);
  const data = await getInsights(user, periodFor(range));
  const { people, learning, classes, meetings, events, community } = data;
  const averageActive = weeklyAverage(people.active);
  const activeHint = [averageActive !== null && `About ${averageActive} a week on average`, people.joined > 0 && `${plural(people.joined, "new member")} joined`]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <PageHeader
        title={nav.label}
        description="How the club is doing: who takes part, what gets learned, and where people wait for an answer."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <Button asChild variant="outline">
            <a href="/admin/insights/members.csv" download>
              <Download aria-hidden data-icon="inline-start" />
              Member report (CSV)
            </a>
          </Button>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <FilterChips
            label="Period"
            chips={RANGES.map((weeks) => ({ label: `Last ${RANGE_LABELS[weeks]}`, href: weeks === 12 ? "/admin/insights" : `/admin/insights?weeks=${weeks}`, active: range === weeks }))}
          />
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <EyeOff aria-hidden className="size-4" />
            Totals only. No student is named on this page.
          </p>
        </div>
      </PageHeader>

      <Section id="participation" title="Participation">
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel
            title="Active members per week"
            value={
              <>
                {people.activeNow} <span className="text-lg text-muted-foreground">of {people.members} this week</span>
              </>
            }
            hint={activeHint}
          >
            <BarChart points={people.active} caption="Members who did something on the site, per week" unit="Active members" tone="teal" />
          </Panel>
          <Panel
            title="Meeting attendance"
            value={
              meetings.average === null ? (
                "—"
              ) : (
                <>
                  {meetings.average} <span className="text-lg text-muted-foreground">per meeting</span>
                </>
              )
            }
            hint="Solid: checked in. Light: said they were going."
          >
            {meetings.points.length > 0 ? (
              <BarChart points={meetings.points} caption="Members who checked in at each meeting, and how many said they were going" unit="Checked in" compareLabel="Said they were going" tone="coral" />
            ) : (
              <EmptyState size="sm" variant="plain" level={3} emoji="raising-hands" tone="coral" title="No meetings in this period" description="Attendance shows up here after the first meeting." />
            )}
          </Panel>
        </div>
      </Section>

      <Section id="learning" title="Learning" className="mt-12">
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel
            title="Lessons finished per week"
            value={total(learning.lessons)}
            hint={`${plural(learning.coursesFinished, "course")} finished · ${plural(learning.quizzes, "quiz", "quizzes")} taken${learning.quizAverage === null ? "" : `, ${learning.quizAverage}% correct on average`}`}
          >
            <BarChart points={learning.lessons} caption="Lessons finished per week" unit="Lessons" tone="sky" />
          </Panel>
          <div className="min-w-0 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
            <table className="w-full text-sm">
              <caption className="px-5 pt-5 pb-3 text-left font-semibold text-muted-foreground">Courses, all time</caption>
              <thead>
                <tr className="border-y border-border/70 text-left text-xs text-muted-foreground">
                  <th scope="col" className="px-5 py-2 font-medium">
                    Course
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Started
                  </th>
                  <th scope="col" className="px-5 py-2 text-right font-medium">
                    Finished
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {learning.courses.map((course) => (
                  <tr key={course.title}>
                    <th scope="row" className="px-5 py-2.5 text-left font-medium">
                      <span className="flex items-center gap-2.5">
                        <Emoji name={course.emoji} size={20} decorative />
                        {course.title}
                      </span>
                    </th>
                    <td className="px-3 py-2.5 text-right tabular-nums">{course.started}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums">
                      {course.finished}
                      {course.started > 0 && <span className="ml-1.5 text-muted-foreground">({percent(course.finished, course.started)}%)</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Section>

      <div className="mt-12 grid gap-x-5 gap-y-12 lg:grid-cols-2">
        <Section id="classes" title="Classes">
          <Facts
            rows={[
              { label: "Active classes", value: classes.active, hint: plural(classes.students, "student"), href: "/admin/classes" },
              { label: "Attendance", value: orDash(classes.attendance, "%"), hint: "Present or late, excused absences not counted" },
              { label: "Assignments turned in", value: classes.turnedIn, hint: classes.onTime === null ? undefined : `${classes.onTime}% on time` },
              { label: "Waiting for a grade", value: classes.waitingForGrade, hint: "Right now, across every class" },
            ]}
          />
        </Section>
        <Section id="community" title="Events and community">
          <Facts
            rows={[
              { label: "Events held", value: events.held, hint: events.held ? `${plural(events.signedUp, "sign-up")}, ${events.attended} attended` : undefined, href: "/admin/events" },
              { label: "Questions asked", value: community.questions, hint: community.answered === null ? undefined : `${community.answered}% answered` },
              { label: "Typical wait for an answer", value: durationLabel(community.answerHours) },
              { label: "Discussions and replies", value: `${community.discussions} · ${community.replies}` },
              { label: "Blog posts published", value: community.posts },
              { label: "Service hours approved", value: community.serviceHours },
            ]}
          />
        </Section>
      </div>
    </>
  );
}
