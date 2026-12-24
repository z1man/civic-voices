import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock3, PencilLine } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { LogoMark } from "@/components/site/logo";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { extractHeadings } from "@/lib/text";
import { CourseCompleteCard } from "@/modules/learn/components/course-complete-card";
import { CoursePath } from "@/modules/learn/components/course-path";
import { CourseSources } from "@/modules/learn/components/course-sources";
import { KnowledgeChecks } from "@/modules/learn/components/knowledge-checks";
import { LessonExtras } from "@/modules/learn/components/lesson-extras";
import { LessonNotes } from "@/modules/learn/components/lesson-notes";
import { LessonPager } from "@/modules/learn/components/lesson-pager";
import { LessonToc, LessonTocCompact } from "@/modules/learn/components/lesson-toc";
import { PrintButton } from "@/modules/learn/components/print-button";
import { ReadingProgress } from "@/modules/learn/components/reading-progress";
import { practiceQuizSlug } from "@/modules/learn/constants";
import { getNote } from "@/modules/learn/notes";
import { READING_PRINT_CSS } from "@/modules/learn/print";
import { getCourseCompletion, getLesson } from "@/modules/learn/queries";
import { getQuizSummary } from "@/modules/practice/queries";

export async function generateMetadata({ params }: PageProps<"/learn/[courseSlug]/[lessonSlug]">): Promise<Metadata> {
  const viewer = await requireUser();
  const { courseSlug, lessonSlug } = await params;
  const data = can(viewer, "learn.use") ? await getLesson(viewer, courseSlug, lessonSlug) : null;
  return { title: data?.lesson.title ?? "Your lesson" };
}

export default async function LessonPage({ params }: PageProps<"/learn/[courseSlug]/[lessonSlug]">) {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) notFound();
  const { courseSlug, lessonSlug } = await params;
  const data = await getLesson(viewer, courseSlug, lessonSlug);
  if (!data) notFound();
  const { course, lesson, completion, preview } = data;
  const quizSlug = practiceQuizSlug(course);
  const [note, courseCompletion, quiz] = await Promise.all([
    preview ? null : getNote(viewer, lesson.id),
    getCourseCompletion(viewer, course.id),
    quizSlug ? getQuizSummary(viewer, quizSlug) : null,
  ]);

  const index = course.lessons.findIndex((item) => item.id === lesson.id);
  const courseHref = `/learn/${course.slug}`;
  const lessonHref = `${courseHref}/${lesson.slug}`;
  const toLink = (item?: { slug: string; title: string }) => item && { href: `${courseHref}/${item.slug}`, title: item.title };
  const next = course.lessons[index + 1];
  const skipped = course.lessons.find((item) => item.status === "published" && !item.completedAt && item.id !== lesson.id);
  // The certificate comes after the last lesson, and after whichever lesson finished the course: the database
  // stamps both completions with the same time because they are saved in one transaction.
  const finishedHere = !!completion && courseCompletion?.completedAt.toISOString() === completion.completedAt;
  const allDone = course.totalLessons > 0 && course.completedLessons === course.totalLessons;
  const showCertificate = !preview && (courseCompletion || allDone) && (!next || finishedHere);
  const headings = [
    ...extractHeadings(lesson.body),
    { id: "knowledge-checks", text: completion ? "Your feedback" : "Check your understanding", level: 2 },
  ];

  return (
    <>
      <style>{READING_PRINT_CSS}</style>
      <ReadingProgress targetId="lesson-reading" tone={course.tone} />
      <p className="mb-5 hidden items-center gap-2 border-b border-border pb-3 text-sm print:flex">
        <LogoMark className="size-6" />
        <span className="font-semibold">{CLUB.name}</span>
        <span aria-hidden>·</span> {course.title}
      </p>
      <PageHeader title={lesson.title} description={lesson.summary} tone={course.tone}
        chapter={{ number: index + 1, label: `of ${course.lessons.length} · ${course.title}` }}
        breadcrumb={[{ label: "Courses", href: "/learn" }, { label: course.title, href: courseHref }, { label: lesson.title }]}
        actions={can(viewer, "courses.manage") && <Button asChild variant="outline" className="print:hidden"><Link href={`/admin/courses/${course.id}/lessons/${lesson.id}`}><PencilLine aria-hidden />Edit lesson</Link></Button>}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden className="size-4" />About {lesson.minutes} minutes, including the activity</span>
          <a href="#knowledge-checks" className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring print:hidden">
            {completion ? "Your saved feedback" : "Jump to knowledge checks"}
          </a>
          <PrintButton label="Print lesson" variant="ghost" size="sm" className="-my-1 -ml-2 text-muted-foreground print:hidden" />
        </div>
      </PageHeader>
      {preview && <p className="mb-6 rounded-xl bg-sun-soft p-4 text-sm text-sun-ink">Staff preview · This draft is hidden from members. Previewing does not grant progress or rewards.</p>}

      <div className="grid gap-8 max-xl:pb-14 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
          <LessonTocCompact headings={headings} className="xl:hidden print:hidden" />
          <article id="lesson-reading" aria-label="Lesson reading" className="rounded-2xl bg-card px-5 py-7 shadow-xs ring-1 ring-foreground/8 sm:px-8 sm:py-9 print:rounded-none print:p-0 print:shadow-none print:ring-0">
            <h2 className="sr-only">Read, reflect, and try it</h2>
            <Markdown source={lesson.body} size="lg" headingIds />
          </article>
        </div>
        <aside aria-label="On this page and your notes" className="min-w-0 max-xl:contents print:hidden">
          <div className="max-xl:contents xl:sticky xl:top-20 xl:-mx-2 xl:max-h-[calc(100svh-6rem)] xl:space-y-6 xl:overflow-y-auto xl:px-2 xl:pt-1 xl:pb-2">
            <LessonToc headings={headings} className="hidden xl:block" />
            {!preview && <LessonNotes key={lesson.id} userId={viewer.id} lessonId={lesson.id} initial={note} />}
          </div>
        </aside>

        <div className="min-w-0 space-y-8 print:hidden">
          <KnowledgeChecks key={`${viewer.id}-${lesson.id}-${lesson.revision}`} account={viewer.id} lessonId={lesson.id} revision={lesson.revision}
            checks={lesson.checks} completion={completion} preview={preview} earnsRewards={can(viewer, "rewards.earn")}
            courseHref={courseHref} nextHref={toLink(next)?.href} skipped={toLink(skipped)}>
            {showCertificate && (
              <CourseCompleteCard course={course} lessonCount={courseCompletion?.lessonCount ?? course.totalLessons} completedAt={courseCompletion?.completedAt ?? null} />
            )}
          </KnowledgeChecks>
          <LessonPager previous={toLink(course.lessons[index - 1])} next={toLink(next)} />
          <LessonExtras course={course} quiz={quiz} askAbout={!preview && can(viewer, "content.post") ? lessonHref : undefined} />
        </div>
        <aside aria-label="Course navigation" className="min-w-0 print:hidden">
          <div className="xl:sticky xl:top-20">
            <h2 className="mb-4 font-display text-xl font-semibold">In this course</h2>
            <CoursePath courseSlug={course.slug} lessons={course.lessons} activeSlug={lesson.slug} compact />
            <CourseSources sources={course.sources} />
            <Button asChild variant="ghost" className="mt-4"><Link href={courseHref}><ArrowLeft aria-hidden />Back to the course</Link></Button>
          </div>
        </aside>
      </div>
    </>
  );
}
