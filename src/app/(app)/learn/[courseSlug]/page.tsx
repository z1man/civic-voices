import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, Clock3, PencilLine } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { ProgressRing } from "@/components/shared/progress-ring";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { CoursePath } from "@/modules/learn/components/course-path";
import { CourseSources } from "@/modules/learn/components/course-sources";
import { getCourse } from "@/modules/learn/queries";
import { PILLAR_LABELS } from "@/modules/learn/types";

export const metadata: Metadata = { title: "Your course" };

export default async function CoursePage({ params }: PageProps<"/learn/[courseSlug]">) {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) notFound();
  const { courseSlug } = await params;
  const course = await getCourse(viewer, courseSlug);
  if (!course) notFound();
  const next = course.lessons.find((lesson) => lesson.status === "published" && !lesson.completedAt);
  const first = next ?? course.lessons.find((lesson) => lesson.status === "published") ?? course.lessons[0];
  const done = course.totalLessons > 0 && course.completedLessons === course.totalLessons;
  return (
    <>
      <PageHeader title={course.title} description={course.summary} emoji={course.emoji} tone={course.tone}
        eyebrow={`${PILLAR_LABELS[course.pillar]} · ${course.level}`}
        breadcrumb={[{ label: "Courses", href: "/learn" }, { label: course.title }]}
        actions={can(viewer, "courses.manage") && <Button asChild variant="outline"><Link href={`/admin/courses/${course.id}`}><PencilLine aria-hidden />Edit course</Link></Button>} />
      {course.status === "draft" && <p className="mb-6 rounded-xl bg-sun-soft p-4 text-sm text-sun-ink">Staff preview · This course is a draft. Members cannot see or complete it.</p>}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <Section id="course-overview" title="What you’ll take with you">
            <Markdown source={course.description} />
          </Section>
          <Section id="course-lessons" title="Your lesson path" description="Small steps, practical activities. Explore at your own pace." className="mt-9">
            {course.lessons.length ? <CoursePath courseSlug={course.slug} lessons={course.lessons} />
              : <EmptyState title="The first lesson is on its way" description="A course manager is putting the finishing touches on this path." emoji="open-book" size="sm" level={3} />}
          </Section>
        </div>
        <aside aria-label="Course details" className="min-w-0 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
            <div className="flex items-center gap-4">
              <ProgressRing value={course.completedLessons} max={course.totalLessons} tone={course.tone} label="Your completed lessons" size={68}>
                {course.completedLessons}/{course.totalLessons}
              </ProgressRing>
              <div><h2 className="font-display text-lg font-semibold">{done ? "Course complete" : "Your progress"}</h2><p className="mt-1 text-xs text-muted-foreground">Private. Always at your pace.</p></div>
            </div>
            <div className="mt-5 space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
              <p className="flex items-center gap-2"><BookOpen aria-hidden className="size-4" />{course.totalLessons} published lessons</p>
              <p className="flex items-center gap-2"><Clock3 aria-hidden className="size-4" />About {course.totalMinutes} minutes</p>
            </div>
            {done && <p className="mt-4 text-sm">You’ve explored every lesson. Revisit whenever an idea could help — your completion stays saved.</p>}
            {first && <Button asChild className="mt-5 w-full"><Link href={`/learn/${course.slug}/${first.slug}`}>
              {course.status === "draft" ? "Preview a lesson" : done ? "Revisit a lesson" : course.completedLessons ? "Continue course" : "Start course"}<ArrowRight aria-hidden />
            </Link></Button>}
          </div>
          <CourseSources sources={course.sources} />
        </aside>
      </div>
    </>
  );
}
