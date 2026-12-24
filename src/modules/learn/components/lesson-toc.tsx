"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { HeadingLink } from "@/lib/text";
import { cn } from "@/lib/utils";

/** The heading being read: the last one that has scrolled past the sticky header. */
function useActiveHeading(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(" ");

  useEffect(() => {
    const targets = key.split(" ").flatMap((id) => document.getElementById(id) ?? []);
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.3;
      const passed = targets.filter((target) => target.getBoundingClientRect().top <= line);
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setActive((atEnd ? targets.at(-1) : passed.at(-1))?.id ?? null);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [key]);

  return active;
}

function TocList({ headings, active }: { headings: HeadingLink[]; active: string | null }) {
  // Lessons start at "##", some handouts at "#": indent relative to the top level in use.
  const top = Math.min(...headings.map((heading) => heading.level));
  return (
    <ol className="border-l border-border">
      {headings.map((heading) => {
        const current = heading.id === active;
        return (
          <li key={heading.id}>
            <a
              href={`#${heading.id}`}
              aria-current={current ? "location" : undefined}
              className={cn(
                "-ml-px block border-l-2 py-1.5 pr-2 text-sm leading-snug text-pretty transition-colors outline-none",
                "focus-visible:rounded-r-md focus-visible:ring-3 focus-visible:ring-ring/50",
                heading.level > top ? "pl-7" : "pl-4",
                current ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
              )}
            >
              {heading.text}
            </a>
          </li>
        );
      })}
    </ol>
  );
}

/** "On this page": anchors to a lesson's headings that follow along while reading. */
export function LessonToc({ headings, className }: { headings: HeadingLink[]; className?: string }) {
  const active = useActiveHeading(headings.map((heading) => heading.id));
  if (!headings.length) return null;
  return (
    <nav aria-labelledby="lesson-toc-title" className={className}>
      <h2 id="lesson-toc-title" className="mb-3 font-sans text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        On this page
      </h2>
      <TocList headings={headings} active={active} />
    </nav>
  );
}

/** The same links folded into one line, for screens without room for a side column. */
export function LessonTocCompact({ headings, className }: { headings: HeadingLink[]; className?: string }) {
  if (!headings.length) return null;
  return (
    <details className={cn("group rounded-xl border border-border bg-card", className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        On this page
        <ChevronDown aria-hidden className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <nav aria-label="On this page" className="px-4 pb-4">
        <TocList headings={headings} active={null} />
      </nav>
    </details>
  );
}
