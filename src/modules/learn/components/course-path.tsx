import Link from "next/link";
import { ArrowRight, Check, Clock3, PencilLine } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LessonOutline } from "../queries";

export function CoursePath({ courseSlug, lessons, activeSlug, compact = false }: {
  courseSlug: string; lessons: LessonOutline[]; activeSlug?: string; compact?: boolean;
}) {
  return (
    <ol className="space-y-3" aria-label="Lessons in order">
      {lessons.map((lesson, index) => (
        <li key={lesson.id}>
          <Link href={`/learn/${courseSlug}/${lesson.slug}`} aria-current={lesson.slug === activeSlug ? "page" : undefined}
            className={cn(
              "group flex min-w-0 items-start gap-3 rounded-xl border p-4 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
              lesson.slug === activeSlug ? "border-primary/40 bg-teal-soft" : "border-border/70 bg-card",
            )}>
            <span aria-hidden className={cn(
              "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums",
              lesson.completedAt ? "bg-leaf-soft text-leaf-ink" : "bg-muted text-muted-foreground",
            )}>
              {lesson.completedAt ? <Check className="size-4" /> : String(index + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0 flex-1">
              <span className={cn("block font-semibold group-hover:text-primary", compact ? "text-sm" : "font-display text-lg")}>{lesson.title}</span>
              {!compact && <p className="mt-1 text-sm text-muted-foreground">{lesson.summary}</p>}
              <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Clock3 aria-hidden className="size-3" />{lesson.minutes} min</span>
                {lesson.completedAt && <span className="font-medium text-leaf-ink">Completed</span>}
                {lesson.status === "draft" && <span className="inline-flex items-center gap-1"><PencilLine aria-hidden className="size-3" />Draft preview</span>}
              </span>
            </div>
            {!compact && <ArrowRight aria-hidden className="mt-2 size-4 shrink-0 text-muted-foreground" />}
          </Link>
        </li>
      ))}
    </ol>
  );
}
