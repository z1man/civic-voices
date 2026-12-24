import Link from "next/link";
import { ArrowLeft, Award, BookOpen, ChartNoAxesColumnIncreasing, Clock3 } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { plural } from "@/lib/text";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { LEVEL_LABELS } from "../constants";
import type { PublicCourseSummary } from "../public";
import { PILLAR_LABELS } from "../types";

/** The tinted band at the top of a public course page. */
export function PublicCourseHero({ course, children }: { course: PublicCourseSummary; children: React.ReactNode }) {
  const t = toneClasses(course.tone);
  const facts = [
    { icon: ChartNoAxesColumnIncreasing, text: LEVEL_LABELS[course.level] },
    { icon: BookOpen, text: plural(course.lessonCount, "lesson") },
    { icon: Clock3, text: `About ${course.minutes} minutes` },
    { icon: Award, text: "Certificate" },
  ];
  return (
    <header className="relative isolate overflow-hidden border-b border-border/70">
      <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 -z-10 opacity-70" />
      <div aria-hidden className={cn("pointer-events-none absolute -top-48 -right-40 -z-10 size-[34rem] rounded-full opacity-80 blur-3xl dark:opacity-45", t.softBg)} />
      <Container className="pt-8 pb-12 sm:pt-12 sm:pb-16">
        <Link href="/courses"
          className="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
          <ArrowLeft aria-hidden className="size-4" />
          All courses
        </Link>
        <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-14">
          <div className="min-w-0">
            <p className={cn("inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold", t.soft)}>{PILLAR_LABELS[course.pillar]}</p>
            <h1 className="mt-4 font-display text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance wrap-break-word sm:text-5xl lg:text-6xl">{course.title}</h1>
            <p className="mt-5 max-w-2xl text-lg text-pretty text-muted-foreground sm:text-xl">{course.summary}</p>
            <ul aria-label="At a glance" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
              {facts.map(({ icon: Icon, text }) => (
                <li key={text} className="inline-flex items-center gap-2"><Icon aria-hidden className={cn("size-4", t.text)} />{text}</li>
              ))}
            </ul>
            <div className="mt-8">{children}</div>
          </div>
          <div aria-hidden className={cn("order-first grid size-24 place-items-center rounded-3xl ring-1 ring-foreground/5 ring-inset md:order-none md:size-56 md:rounded-[2.5rem]", t.softBg)}>
            <Emoji name={course.emoji} size={128} decorative priority className="size-16 -rotate-6 md:size-32" />
          </div>
        </div>
      </Container>
    </header>
  );
}
