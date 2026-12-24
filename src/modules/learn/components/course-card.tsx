import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, CheckCircle2, Clock3 } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { ProgressRing } from "@/components/shared/progress-ring";
import { plural } from "@/lib/text";
import { tone, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { LEVEL_LABELS } from "../constants";
import type { PublicCourseSummary } from "../public";
import type { CourseOverview } from "../queries";
import { PILLAR_LABELS } from "../types";

type CardCourse = {
  title: string; summary: string; emoji: string; tone: Tone;
  pillar: keyof typeof PILLAR_LABELS; level: keyof typeof LEVEL_LABELS;
};

function CourseCardFrame({ href, course, lessons, minutes, children }: {
  href: string; course: CardCourse; lessons: number; minutes: number;
  /** The line at the bottom: what opening the card leads to. */
  children: React.ReactNode;
}) {
  return (
    <Link href={href}
      className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-reduce:transition-none">
      <div className={cn("relative flex items-center justify-between px-6 py-5", tone(course.tone).softBg)}>
        <Emoji name={course.emoji} size={52} decorative />
        <span className={cn("rounded-full bg-card/75 px-3 py-1 text-xs font-semibold", tone(course.tone).text)}>
          {PILLAR_LABELS[course.pillar]}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{LEVEL_LABELS[course.level]}</p>
        <h3 className="mt-2 font-display text-xl leading-snug font-semibold group-hover:text-primary">{course.title}</h3>
        <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{course.summary}</p>
        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><BookOpen aria-hidden className="size-3.5" />{plural(lessons, "lesson")}</span>
          <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden className="size-3.5" />{minutes} min</span>
        </div>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/70 pt-4">{children}</div>
      </div>
    </Link>
  );
}

/** A course in the members' library, with the viewer's own progress. */
export function CourseCard({ course }: { course: CourseOverview }) {
  const complete = course.totalLessons > 0 && course.completedLessons === course.totalLessons;
  return (
    <CourseCardFrame href={`/learn/${course.slug}`} course={course} lessons={course.totalLessons} minutes={course.totalMinutes}>
      <span className={cn("inline-flex items-center gap-2 text-sm font-semibold", complete ? "text-leaf-ink" : "text-primary")}>
        {complete ? <CheckCircle2 aria-hidden className="size-4" /> : <ArrowUpRight aria-hidden className="size-4" />}
        {complete ? "Completed" : course.completedLessons > 0 ? "Keep going" : "Explore this course"}
      </span>
      <ProgressRing value={course.completedLessons} max={course.totalLessons} size={40} thickness={3}
        tone={course.tone} label={`${course.title}: lessons complete`}>
        <span className="text-[10px]">{course.completedLessons}/{course.totalLessons}</span>
      </ProgressRing>
    </CourseCardFrame>
  );
}

/** A course on the public site. */
export function PublicCourseCard({ course }: { course: PublicCourseSummary }) {
  return (
    <CourseCardFrame href={`/courses/${course.slug}`} course={course} lessons={course.lessonCount} minutes={course.minutes}>
      <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
        See what&apos;s inside
        <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </span>
    </CourseCardFrame>
  );
}
