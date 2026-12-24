import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpenText, LockKeyhole, ScrollText, ShieldCheck } from "lucide-react";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { Highlight } from "@/components/shared/highlight";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { getCurrentUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { PublicCourseCard } from "@/modules/learn/components/course-card";
import { LessonSteps } from "@/modules/learn/components/lesson-steps";
import { listPublicCourses } from "@/modules/learn/queries";
import { courseListJsonLd } from "@/modules/learn/seo";
import { PILLARS, PILLAR_LABELS } from "@/modules/learn/types";
import { JoinBand } from "@/modules/site/components/join-band";
import { JsonLd } from "@/modules/site/components/json-ld";
import { SiteHeading } from "@/modules/site/components/site-heading";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

export const metadata: Metadata = pageMetadata({
  title: "Courses",
  description: `Short, self-paced courses in writing, public speaking, and civics for ${CLUB.grades.label.toLowerCase()}. See what each one covers and read a full sample lesson.`,
  path: "/courses",
});

const FAMILY_FACTS = [
  { icon: BookOpenText, title: "Read before you decide", text: "The first lesson of every course on this page is open to everyone, in full. No account needed." },
  { icon: ScrollText, title: "Sources you can check", text: "Course pages list their references, with links to the originals." },
  { icon: LockKeyhole, title: "Private by design", text: "Progress, answers, and notes never appear on public pages, and there are no ads." },
];

export default async function CoursesPage({ searchParams }: PageProps<"/courses">) {
  const [{ pillar }, courses, viewer] = await Promise.all([searchParams, listPublicCourses(), getCurrentUser()]);
  const filter = PILLARS.find((value) => value === pillar) ?? null;
  const shown = filter ? courses.filter((course) => course.pillar === filter) : courses;
  const sample = courses[0];

  return (
    <>
      <JsonLd data={courseListJsonLd(courses)} />
      <SitePageHeader eyebrow="Courses" emoji="graduation-cap" tone="teal"
        title={<>Learn to write, speak, and <Highlight>take part</Highlight></>}
        description={`Short, self-paced courses for ${CLUB.grades.label.toLowerCase()}. Clear lessons, things to try, and a certificate at the end.`}
        actions={viewer ? (
          <Button asChild size="lg" className="h-11 rounded-full px-5"><Link href="/learn">Open my courses<ArrowRight aria-hidden data-icon="inline-end" /></Link></Button>
        ) : sample && (
          <Button asChild size="lg" className="h-11 rounded-full px-5"><Link href={`/courses/${sample.slug}/preview`}>Read a sample lesson<ArrowRight aria-hidden data-icon="inline-end" /></Link></Button>
        )} />

      <Container className="py-12 sm:py-16">
        <section aria-labelledby="catalog-title">
          <h2 id="catalog-title" className="sr-only">All courses</h2>
          {courses.length ? (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <FilterChips label="Filter courses by topic" chips={[
                  { label: "All", href: "/courses", active: !filter, count: courses.length },
                  ...PILLARS.map((value) => ({
                    label: PILLAR_LABELS[value], href: `/courses?pillar=${value}`, active: filter === value,
                    count: courses.filter((course) => course.pillar === value).length,
                  })),
                ]} />
                <p aria-live="polite" className="text-sm text-muted-foreground">
                  {plural(shown.length, "course")} · {plural(shown.reduce((sum, course) => sum + course.lessonCount, 0), "lesson")}
                </p>
              </div>
              {shown.length ? (
                <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {shown.map((course) => <li key={course.slug}><PublicCourseCard course={course} /></li>)}
                </ul>
              ) : (
                <EmptyState emoji="open-book" title="Nothing in this topic yet" description="New courses are added over the year. Have a look at the others in the meantime."
                  action={<Button asChild variant="outline" className="rounded-full"><Link href="/courses">See all courses</Link></Button>} />
              )}
            </>
          ) : (
            <EmptyState emoji="books" size="lg" title="No public courses right now"
              description="Courses that everyone can look into will appear here. Members find all of theirs after signing in."
              action={<Button asChild variant="outline" className="rounded-full"><Link href="/schedule">See the meeting schedule</Link></Button>} />
          )}
        </section>

        <section aria-labelledby="how-title" className="mt-20 sm:mt-28">
          <SiteHeading id="how-title" eyebrow="How it works" tone="teal" title="One small step at a time"
            description="Lessons keep the same rhythm, so students always know what comes next." />
          <LessonSteps />
        </section>

        <section aria-labelledby="families-title" className="mt-20 rounded-3xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:mt-28 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-teal-ink uppercase"><ShieldCheck aria-hidden className="size-4" />For families</p>
              <h2 id="families-title" className="mt-3 font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">See exactly what your student will learn</h2>
              <p className="mt-4 text-muted-foreground">
                Courses come with {CLUB.name} membership, which is open to {CLUB.grades.label.toLowerCase()} at {CLUB.school}.
              </p>
              <p className="mt-4 text-sm font-semibold">
                <Link href="/privacy" className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline">How we protect members&apos; privacy<ArrowRight aria-hidden className="size-3.5" /></Link>
              </p>
            </div>
            <ul className="grid gap-6">
              {FAMILY_FACTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal-soft text-teal-ink"><Icon className="size-5" /></span>
                  <div>
                    <h3 className="font-display text-lg font-semibold tracking-tight">{title}</h3>
                    <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </Container>

      <JoinBand signedIn={!!viewer} />
    </>
  );
}
