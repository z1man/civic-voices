import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Clock3 } from "lucide-react";
import { ChapterLabel } from "@/components/shared/chapter-label";
import { Container } from "@/components/shared/container";
import { Markdown } from "@/components/shared/markdown";
import { getCurrentUser } from "@/lib/auth/session";
import { extractHeadings, plural } from "@/lib/text";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CourseCta } from "@/modules/learn/components/course-cta";
import { LessonToc, LessonTocCompact } from "@/modules/learn/components/lesson-toc";
import { ReadingProgress } from "@/modules/learn/components/reading-progress";
import { getPublicPreview } from "@/modules/learn/queries";
import { pageMetadata } from "@/modules/site/seo";

export async function generateMetadata({ params }: PageProps<"/courses/[courseSlug]/preview">): Promise<Metadata> {
  const preview = await getPublicPreview((await params).courseSlug);
  if (!preview) return { title: "Lesson not found", robots: { index: false, follow: true } };
  const { course, lesson } = preview;
  return pageMetadata({
    title: `${lesson.title} (sample lesson)`,
    description: `${lesson.summary} The first lesson of ${course.title}, open to everyone.`,
    path: `/courses/${course.slug}/preview`,
  });
}

/** The first lesson of a course, to read without an account. The query behind it never loads the knowledge checks. */
export default async function LessonPreviewPage({ params }: PageProps<"/courses/[courseSlug]/preview">) {
  const { courseSlug } = await params;
  const [preview, viewer] = await Promise.all([getPublicPreview(courseSlug), getCurrentUser()]);
  if (!preview) notFound();
  const { course, lesson } = preview;
  const t = toneClasses(course.tone);
  const headings = extractHeadings(lesson.body);
  const rest = course.lessons.slice(1);
  const included = [
    rest.length > 0 && plural(rest.length, "more lesson"),
    "Three questions with feedback after every lesson",
    "Private notes next to the text",
    "A certificate when you finish",
  ].filter((item) => typeof item === "string");

  return (
    <>
      <ReadingProgress targetId="lesson-reading" tone={course.tone} />
      <header className="border-b border-border/70">
        <Container className="pt-8 pb-10 sm:pt-12 sm:pb-12">
          <Link href={`/courses/${course.slug}`}
            className="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
            <ArrowLeft aria-hidden className="size-4" />
            {course.title}
          </Link>
          <div className="mt-6 max-w-3xl">
            <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className={cn("inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold", t.soft)}>Sample lesson</span>
              <ChapterLabel as="span" number={lesson.number} label={`of ${course.lessonCount}`} tone={course.tone === "ink" ? "coral" : course.tone} />
            </p>
            <h1 className="mt-4 font-display text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance wrap-break-word sm:text-5xl">{lesson.title}</h1>
            <p className="mt-4 text-lg text-pretty text-muted-foreground">{lesson.summary}</p>
            <p className="mt-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground"><Clock3 aria-hidden className="size-4" />About {lesson.minutes} minutes, including the activity</p>
          </div>
        </Container>
      </header>

      <Container className="py-10 sm:py-14">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-16">
          <div className="min-w-0">
            <LessonTocCompact headings={headings} className="mb-8 lg:hidden" />
            <article id="lesson-reading" aria-label="Lesson reading" className="max-w-[44rem]">
              <Markdown source={lesson.body} size="lg" headingIds />
            </article>
          </div>
          <aside className="max-lg:hidden"><LessonToc headings={headings} className="sticky top-24" /></aside>
        </div>

        <section aria-labelledby="continue-title" className={cn("mt-14 rounded-3xl p-6 ring-1 ring-foreground/8 sm:mt-20 sm:p-10", t.softBg)}>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
            <div>
              <h2 id="continue-title" className="font-display text-3xl leading-tight font-semibold tracking-tight text-balance">That was lesson 1 of {course.title}</h2>
              <p className="mt-3 text-muted-foreground">
                {rest.length ? <>Next up: <span className="font-semibold text-foreground">{rest[0].title}</span>. {rest[0].summary}</> : "Members can also check what they learned and keep notes."}
              </p>
              <CourseCta slug={course.slug} signedIn={!!viewer} className="mt-6" />
            </div>
            <div>
              <h3 className="font-sans text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">In the full course</h3>
              <ul className="mt-4 space-y-3">
                {included.map((item) => (
                  <li key={item} className="flex items-start gap-3"><Check aria-hidden className={cn("mt-1 size-4 shrink-0", t.text)} />{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </Container>
    </>
  );
}
