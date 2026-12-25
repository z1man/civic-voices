import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { cn } from "@/lib/utils";
import { CHAPTERS, guideHref } from "../service";
import type { GuideChapter, GuideSection } from "../types";

const LINK = "rounded-lg outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50";

function Topics({ chapter, section }: { chapter: GuideChapter; section: GuideSection }) {
  return (
    <ul className="space-y-0.5">
      {chapter.sections.map((item) => {
        const current = item.id === section.id;
        return (
          <li key={item.id}>
            <Link
              href={guideHref(chapter.id, item.id)}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 px-2.5 py-2 text-sm leading-snug font-medium",
                LINK,
                current ? "bg-card font-semibold shadow-xs ring-1 ring-foreground/8" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              <Emoji name={item.emoji} size={20} decorative />
              {item.title}
            </Link>
            {current && item.tasks.length > 1 && (
              <ul className="my-1.5 ml-[1.3rem] border-l border-border">
                {item.tasks.map((task) => (
                  <li key={task.id}>
                    <a href={`#${task.id}`} className={cn("ml-3 block px-2 py-1 text-sm leading-snug text-muted-foreground hover:text-foreground", LINK)}>
                      {task.title}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The topics of this chapter, with the tasks of the open one: beside the text, or folded above it on a phone. */
export function GuideNav({ chapter, section }: { chapter: GuideChapter; section: GuideSection }) {
  return (
    <div className="print:hidden">
      <details className="group rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          All topics for {chapter.title.toLowerCase()}
          <ChevronDown aria-hidden className="ml-auto size-4 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <nav aria-label="Guide topics" className="border-t border-border/70 p-2">
          <Topics chapter={chapter} section={section} />
        </nav>
      </details>

      <nav aria-label="Guide topics" className="sticky top-20 -m-2 hidden max-h-[calc(100svh-6rem)] overflow-y-auto p-2 lg:block">
        <p className="px-2.5 pb-2 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">{chapter.title}</p>
        <Topics chapter={chapter} section={section} />
        <p className="mt-6 px-2.5 pb-2 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Other guides</p>
        <ul className="space-y-0.5">
          {CHAPTERS.filter((other) => other.id !== chapter.id).map((other) => (
            <li key={other.id}>
              <Link href={guideHref(other.id)} className={cn("flex items-center gap-2.5 px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-foreground/5 hover:text-foreground", LINK)}>
                <Emoji name={other.emoji} size={18} decorative />
                {other.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
