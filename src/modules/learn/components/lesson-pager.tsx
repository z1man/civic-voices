import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

type LessonLink = { href: string; title: string };

function PagerLink({ lesson, direction }: { lesson: LessonLink; direction: "previous" | "next" }) {
  const next = direction === "next";
  const Icon = next ? ArrowRight : ArrowLeft;
  return (
    <Link href={lesson.href} className={cn(
      "group flex min-w-0 items-center gap-3 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none",
      next && "flex-row-reverse text-right sm:col-start-2",
    )}>
      <Icon aria-hidden className={cn(
        "size-5 shrink-0 text-muted-foreground transition-transform group-hover:text-primary motion-reduce:transition-none",
        next ? "group-hover:translate-x-0.5" : "group-hover:-translate-x-0.5",
      )} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-muted-foreground">{next ? "Next lesson" : "Previous lesson"}</span>{" "}
        <span className="mt-0.5 block font-display text-base leading-snug font-semibold text-balance group-hover:text-primary">{lesson.title}</span>
      </span>
    </Link>
  );
}

/** The lessons on either side of this one. */
export function LessonPager({ previous, next }: { previous?: LessonLink; next?: LessonLink }) {
  if (!previous && !next) return null;
  return (
    <nav aria-label="Previous and next lesson" className="grid gap-3 sm:grid-cols-2">
      {previous && <PagerLink lesson={previous} direction="previous" />}
      {next && <PagerLink lesson={next} direction="next" />}
    </nav>
  );
}
