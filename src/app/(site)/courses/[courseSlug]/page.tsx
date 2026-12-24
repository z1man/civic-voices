import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpenText, Users } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Markdown } from "@/components/shared/markdown";
import { ShareButton } from "@/components/shared/share-button";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { getCurrentUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { PublicCourseCard } from "@/modules/learn/components/course-card";
import { CourseCta } from "@/modules/learn/components/course-cta";
import { SourceList } from "@/modules/learn/components/course-sources";
import { PublicCourseHero } from "@/modules/learn/components/public-course-hero";
import { PublicLessonOutline } from "@/modules/learn/components/public-lesson-outline";
import { getPublicCourse, listPublicCourses, type PublicCourse } from "@/modules/learn/queries";
import { courseJsonLd } from "@/modules/learn/seo";
import { JsonLd } from "@/modules/site/components/json-ld";
import { SiteHeading } from "@/modules/site/components/site-heading";
import { pageMetadata } from "@/modules/site/seo";

export async function generateMetadata({ params }: PageProps<"/courses/[courseSlug]">): Promise<Metadata> {
  const course = await getPublicCourse((await params).courseSlug);
  if (!course) return { title: "Course not found", robots: { index: false, follow: true } };
  return pageMetadata({ title: course.title, description: course.summary, path: `/courses/${course.slug}` });
}

const EXPERIENCE: Record<PublicCourse["pillar"], string> = {
  write: "already write essays or reports for school and want to go further",
  speak: "have given a talk or two and want to go further",
  engage: "know the basics of how a community works and want to go further",
};

function whoItsFor({ level, pillar }: PublicCourse): string {
  return level === "beginner"
    ? `Students in ${CLUB.grades.label.toLowerCase()} who are new to this. No experience needed.`
    : `Students in ${CLUB.grades.label.toLowerCase()} who ${EXPERIENCE[pillar]}.`;
}

const CARD = "rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8";
const H2 = "font-display text-2xl font-semibold tracking-tight sm:text-3xl";

/** One course for visitors. No loading boundary sits above it, so an unknown course answers with a real 404. */
export default async function PublicCoursePage({ params }: PageProps<"/courses/[courseSlug]">) {
  const { courseSlug } = await params;
  const [course, viewer, all] = await Promise.all([getPublicCourse(courseSlug), getCurrentUser(), listPublicCourses()]);
  if (!course) notFound();
  const signedIn = !!viewer;
  const others = all.filter((item) => item.slug !== course.slug)
    .sort((a, b) => Number(b.pillar === course.pillar) - Number(a.pillar === course.pillar)).slice(0, 3);

  return (
    <>
      <JsonLd data={courseJsonLd(course)} />
      <PublicCourseHero course={course}><CourseCta slug={course.slug} signedIn={signedIn} /></PublicCourseHero>

      <Container className="py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
          <div className="min-w-0 space-y-14">
            <section aria-labelledby="learn-title">
              <h2 id="learn-title" className={H2}>What you&apos;ll learn</h2>
              <Markdown source={course.description} size="lg" className="mt-5" />
            </section>
            <section aria-labelledby="lessons-title">
              <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id="lessons-title" className={H2}>Lessons</h2>
                <p className="text-sm text-muted-foreground">{plural(course.lessonCount, "lesson")} · about {course.minutes} minutes in all</p>
              </div>
              <PublicLessonOutline course={course} signedIn={signedIn} />
            </section>
            {course.sources.length > 0 && (
              <section aria-labelledby="sources-title">
                <h2 id="sources-title" className={H2}>Sources</h2>
                <p className="mt-3 mb-5 text-muted-foreground">The references this course was written from, and good places to read more.</p>
                <SourceList sources={course.sources} />
              </section>
            )}
          </div>

          <aside aria-label="About this course" className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <section aria-labelledby="sample-title" className={CARD}>
              <h2 id="sample-title" className="flex items-center gap-2.5 font-display text-xl font-semibold"><BookOpenText aria-hidden className="size-5 text-teal-ink" />{signedIn ? "Open to everyone" : "Try before you join"}</h2>
              <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
                {signedIn
                  ? "Anyone can read the first lesson without an account. Share it with your family or a friend."
                  : `Read the whole first lesson, “${course.lessons[0].title}”. It takes about ${course.lessons[0].minutes} minutes.`}
              </p>
              <Button asChild variant="outline" size="lg" className="mt-4 w-full rounded-full">
                <Link href={`/courses/${course.slug}/preview`}>Read the first lesson<ArrowRight aria-hidden data-icon="inline-end" /></Link>
              </Button>
            </section>
            <section aria-labelledby="who-title" className={CARD}>
              <h2 id="who-title" className="flex items-center gap-2.5 font-display text-xl font-semibold"><Users aria-hidden className="size-5 text-teal-ink" />Who it&apos;s for</h2>
              <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{whoItsFor(course)}</p>
              {!signedIn && (
                <p className="mt-3 border-t border-border/70 pt-3 text-sm leading-relaxed text-muted-foreground">
                  Courses are for {CLUB.name} members. The club is open to students at {CLUB.school}.{" "}
                  <Link href="/join" className="font-semibold text-primary underline-offset-4 hover:underline">See how to join</Link>
                </p>
              )}
            </section>
            <ShareButton title={`${course.title} · ${CLUB.name}`} path={`/courses/${course.slug}`} label="Share this course" size="default" className="w-full rounded-full" />
          </aside>
        </div>
      </Container>

      {others.length > 0 && (
        <section aria-labelledby="more-courses-title" className="border-t border-border/70 bg-muted/30">
          <Container className="py-14 sm:py-20">
            <SiteHeading id="more-courses-title" eyebrow="Keep exploring" tone="teal" title="More courses"
              actions={<Button asChild variant="outline" className="rounded-full"><Link href="/courses">All courses<ArrowRight aria-hidden data-icon="inline-end" /></Link></Button>} />
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((item) => <li key={item.slug}><PublicCourseCard course={item} /></li>)}
            </ul>
          </Container>
        </section>
      )}
    </>
  );
}
