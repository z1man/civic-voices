import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock3, PencilLine } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { CoursePath } from "@/modules/learn/components/course-path";
import { CourseSources } from "@/modules/learn/components/course-sources";
import { KnowledgeChecks } from "@/modules/learn/components/knowledge-checks";
import { getLesson } from "@/modules/learn/queries";

export const metadata: Metadata = { title: "Your lesson" };

export default async function LessonPage({ params }: PageProps<"/learn/[courseSlug]/[lessonSlug]">) {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) notFound();
  const { courseSlug, lessonSlug } = await params;
  const data = await getLesson(viewer, courseSlug, lessonSlug);
  if (!data) notFound();
  const { course, lesson, completion, preview } = data;
  const index = course.lessons.findIndex((item) => item.id === lesson.id);
  const next = course.lessons[index + 1];
  const courseHref = `/learn/${course.slug}`;
  return (
    <>
      <PageHeader title={lesson.title} description={lesson.summary} tone={course.tone}
        chapter={{ number: index + 1, label: `of ${course.lessons.length} · ${course.title}` }}
        breadcrumb={[{ label: "Courses", href: "/learn" }, { label: course.title, href: courseHref }, { label: lesson.title }]}
        actions={can(viewer, "courses.manage") && <Button asChild variant="outline"><Link href={`/admin/courses/${course.id}/lessons/${lesson.id}`}><PencilLine aria-hidden />Edit lesson</Link></Button>}>
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden className="size-4" />About {lesson.minutes} minutes, including the activity</span>
          <a href="#knowledge-checks" className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            {completion ? "Your saved feedback" : "Jump to knowledge checks"}
          </a>
        </div>
      </PageHeader>
      {preview && <p className="mb-6 rounded-xl bg-sun-soft p-4 text-sm text-sun-ink">Staff preview · This draft is hidden from members. Previewing does not grant progress or rewards.</p>}
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          <article aria-label="Lesson reading" className="rounded-2xl bg-card px-5 py-7 shadow-xs ring-1 ring-foreground/8 sm:px-8 sm:py-9">
            <h2 className="sr-only">Read, reflect, and try it</h2>
            <Markdown source={lesson.body} size="lg" />
          </article>
          <KnowledgeChecks key={`${lesson.id}-${lesson.revision}`} lessonId={lesson.id} revision={lesson.revision}
            checks={lesson.checks} completion={completion} preview={preview} earnsRewards={can(viewer, "rewards.earn")}
            courseHref={courseHref} nextHref={next ? `${courseHref}/${next.slug}` : undefined} />
        </div>
        <aside aria-label="Course navigation" className="min-w-0 xl:sticky xl:top-24">
          <h2 className="mb-4 font-display text-xl font-semibold">In this course</h2>
          <CoursePath courseSlug={course.slug} lessons={course.lessons} activeSlug={lesson.slug} compact />
          <CourseSources sources={course.sources} />
          <Button asChild variant="ghost" className="mt-4"><Link href={courseHref}><ArrowLeft aria-hidden />Back to the course</Link></Button>
        </aside>
      </div>
    </>
  );
}
