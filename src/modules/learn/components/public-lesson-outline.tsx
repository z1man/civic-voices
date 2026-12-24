import Link from "next/link";
import { ArrowRight, Clock3, LockKeyhole } from "lucide-react";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { PublicCourse } from "../public";

/** Every lesson of a course on the public site. Only the first one can be opened there. */
export function PublicLessonOutline({ course, signedIn }: { course: PublicCourse; signedIn: boolean }) {
  const t = toneClasses(course.tone);
  return (
    <ol className="divide-y divide-border/70 overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8">
      {course.lessons.map((lesson) => {
        const sample = lesson.number === 1;
        return (
          <li key={lesson.number} className="flex gap-4 p-5 sm:gap-5 sm:p-6">
            <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full font-display text-base font-semibold tabular-nums", sample ? t.strong : t.soft)}>
              {lesson.number}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-lg leading-snug font-semibold tracking-tight">{lesson.title}</h3>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{lesson.summary}</p>
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden className="size-3.5" />{lesson.minutes} min</span>
                {sample ? (
                  <Link href={`/courses/${course.slug}/preview`} className="inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline">
                    Read this lesson now<ArrowRight aria-hidden className="size-3.5" />
                  </Link>
                ) : !signedIn && (
                  <span className="inline-flex items-center gap-1.5"><LockKeyhole aria-hidden className="size-3.5" />For members</span>
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
