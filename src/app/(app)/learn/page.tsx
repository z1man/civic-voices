import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LockKeyhole, Settings2 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { CourseCard } from "@/modules/learn/components/course-card";
import { ContinueLearningWidget } from "@/modules/learn/components/hub-widget";
import { LearnTabs } from "@/modules/learn/components/learn-tabs";
import { getContinueLearning, listPublishedCourses } from "@/modules/learn/queries";
import { PILLARS, PILLAR_LABELS } from "@/modules/learn/types";

export const metadata: Metadata = { title: "Courses" };

export default async function LearnPage({ searchParams }: PageProps<"/learn">) {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) notFound();
  const { pillar } = await searchParams;
  const filter = PILLARS.find((value) => value === pillar) ?? "all";
  const [courses, next] = await Promise.all([listPublishedCourses(viewer), getContinueLearning(viewer.id)]);
  const shown = filter === "all" ? courses : courses.filter((course) => course.pillar === filter);
  const completed = courses.reduce((sum, course) => sum + course.completedLessons, 0);
  const total = courses.reduce((sum, course) => sum + course.totalLessons, 0);
  return (
    <>
      <PageHeader title="Courses" eyebrow="Your civic studio" emoji="books" tone="teal" rule={false} className="mb-4 sm:mb-5"
        description="One small lesson. One useful idea. Build your confidence in writing, speaking, and making a difference."
        actions={can(viewer, "courses.manage") && <Button asChild variant="outline"><Link href="/admin/courses"><Settings2 aria-hidden />Manage courses</Link></Button>}>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <LockKeyhole aria-hidden className="size-4" />
          Your private notebook <span aria-hidden>·</span> {completed} of {total} lessons complete
        </p>
      </PageHeader>
      <LearnTabs />
      {next && <div className="mb-10"><ContinueLearningWidget data={next} showAllLink={false} /></div>}
      {total > 0 && completed === total && (
        <div className="mb-8 rounded-2xl border border-leaf/30 bg-leaf-soft p-6">
          <h2 className="font-display text-xl font-semibold">Every chapter, explored.</h2>
          <p className="mt-2 text-sm">You’ve completed the current library. Revisit an idea, try an activity with a friend, or come back for new lessons.</p>
        </div>
      )}
      <Section id="course-library" title="Find your next idea" description="Follow a course in order, or explore the lesson you need today. There’s no race.">
        <FilterChips label="Filter courses by subject" className="mb-5" chips={(["all", ...PILLARS] as const).map((value) => ({
          label: value === "all" ? "All courses" : PILLAR_LABELS[value],
          href: value === "all" ? "/learn" : `/learn?pillar=${value}`,
          active: filter === value,
          count: value === "all" ? courses.length : courses.filter((course) => course.pillar === value).length,
        }))} />
        {shown.length ? (
          <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">{shown.map((course) => <CourseCard key={course.id} course={course} />)}</div>
        ) : (
          <EmptyState emoji="open-book" title={courses.length ? "A new chapter is on its way" : "Your learning library is taking shape"}
            description={courses.length ? "There aren’t any published courses in this subject yet. Explore another one while our leaders prepare more." : "Our leaders are preparing short, practical lessons. Published courses will appear here."}
            action={can(viewer, "courses.manage") ? <Button asChild><Link href="/admin/courses">Prepare a course</Link></Button>
              : courses.length ? <Button asChild variant="outline"><Link href="/learn">Browse all courses</Link></Button> : undefined} />
        )}
      </Section>
    </>
  );
}
