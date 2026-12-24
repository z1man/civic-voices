import Link from "next/link";
import { ArrowRight, BookOpen, Clock3 } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { LEVEL_LABELS } from "@/modules/learn/constants";
import type { PublicCourseSummary } from "@/modules/learn/public";
import { PILLAR_LABELS } from "@/modules/learn/types";
import { Reveal } from "../reveal";
import { SiteHeading } from "../site-heading";

function CourseTile({ course }: { course: PublicCourseSummary }) {
  const t = tone(course.tone);
  return (
    <article className="group relative flex h-full gap-4 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 transition-shadow duration-200 hover:shadow-md has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50 sm:p-6">
      <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", t.softBg)}>
        <Emoji name={course.emoji} size={36} decorative />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className={cn("text-xs font-semibold", t.text)}>
          {PILLAR_LABELS[course.pillar]} · {LEVEL_LABELS[course.level]}
        </p>
        <h3 className="mt-1 font-display text-xl leading-snug font-semibold tracking-tight text-balance">
          <Link href={`/courses/${course.slug}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4">
            {course.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[0.9375rem] text-pretty text-muted-foreground">{course.summary}</p>
        <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen aria-hidden className="size-3.5" />
            {plural(course.lessonCount, "lesson")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 aria-hidden className="size-3.5" />
            {course.minutes} min
          </span>
        </p>
      </div>
    </article>
  );
}

/** "Start learning": the first published courses, straight from the catalog. Renders nothing without courses. */
export function CoursesSection({ courses }: { courses: PublicCourseSummary[] }) {
  if (courses.length === 0) return null;
  return (
    <section aria-labelledby="home-courses-title" id="courses" className="border-y border-border/60 bg-card/40">
      <Container className="py-20 sm:py-28">
        <SiteHeading
          id="home-courses-title"
          eyebrow="Online courses"
          tone="sky"
          title={
            <>
              Start <em className="font-medium">learning</em> today
            </>
          }
          description="Short, self-paced courses written for grades 6–11. The first lesson of each one is open to everyone."
          actions={
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/courses">
                All courses
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          }
        />
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
          {courses.map((course, index) => (
            <li key={course.slug}>
              <Reveal delay={(index % 2) * 80} className="h-full">
                <CourseTile course={course} />
              </Reveal>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
