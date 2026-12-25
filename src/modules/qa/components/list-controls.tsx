import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { QA_FILTER_LABELS, QA_FILTERS, QA_LIMITS, QA_TAG_META, QA_TAGS } from "../constants";
import type { QaCounts } from "../queries";
import { qaListHref, type QaListParams } from "../service";

const CHIP =
  "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium whitespace-nowrap ring-1 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/** Search box (GET, client-side navigation via next/form). Keeps the current filter and topic. */
export function QaSearchForm({ params }: { params: QaListParams }) {
  return (
    <Form action="/qa" scroll={false} role="search" aria-label="Search questions" className="flex w-full gap-2">
      <div className="relative min-w-0 flex-1">
        <label htmlFor="qa-search" className="sr-only">Search questions</label>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          key={params.q}
          id="qa-search"
          name="q"
          type="search"
          defaultValue={params.q}
          maxLength={QA_LIMITS.searchMax}
          placeholder="Search questions and details…"
          autoComplete="off"
          className="h-10 bg-card pl-9 shadow-xs"
        />
      </div>
      {params.filter !== "all" && <input type="hidden" name="filter" value={params.filter} />}
      {params.tag && <input type="hidden" name="tag" value={params.tag} />}
      <Button type="submit" size="lg" variant="secondary">Search</Button>
    </Form>
  );
}

/** All / Unanswered / Answered / Mine with live counts for the current topic + search. */
export function QaFilterChips({ params, counts }: { params: QaListParams; counts: QaCounts }) {
  return (
    <nav aria-label="Show questions" className="fade-more-x relative -mx-1 overflow-x-auto px-1 py-1">
      <ul className="flex w-max items-center gap-1.5">
        {QA_FILTERS.map((filter) => {
          const active = params.filter === filter;
          return (
            <li key={filter}>
              <Link
                href={qaListHref({ ...params, filter, page: 1 })}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  CHIP,
                  active ? "bg-foreground text-background ring-foreground" : "bg-card text-muted-foreground ring-foreground/10 hover:bg-muted hover:text-foreground",
                )}
              >
                {QA_FILTER_LABELS[filter]}
                <span
                  className={cn(
                    "min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold tabular-nums",
                    active
                      ? "bg-background/20 text-background"
                      : filter === "unanswered" && counts.unanswered > 0
                        ? "bg-sky-strong text-on-sky"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {counts[filter]}
                  <span className="sr-only"> {counts[filter] === 1 ? "question" : "questions"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Topic filter: "All topics" plus one chip per tag (emoji + label). Scrolls on phones, wraps on larger screens. */
export function QaTopicChips({ params }: { params: QaListParams }) {
  return (
    <nav aria-label="Topics" className="max-sm:fade-more-x relative -mx-1 overflow-x-auto px-1 py-1 sm:overflow-visible">
      <ul className="flex w-max items-center gap-1.5 sm:w-auto sm:flex-wrap">
        <li>
          <Link
            href={qaListHref({ ...params, tag: null, page: 1 })}
            scroll={false}
            aria-current={!params.tag ? "page" : undefined}
            className={cn(
              CHIP,
              "h-8 px-3",
              !params.tag ? "bg-secondary text-secondary-foreground ring-primary/25" : "bg-card text-muted-foreground ring-foreground/10 hover:bg-muted hover:text-foreground",
            )}
          >
            All topics
          </Link>
        </li>
        {QA_TAGS.map((tag) => {
          const meta = QA_TAG_META[tag];
          const active = params.tag === tag;
          const t = tone(meta.tone);
          return (
            <li key={tag}>
              <Link
                href={qaListHref({ ...params, tag, page: 1 })}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  CHIP,
                  "h-8 gap-1.5 px-3",
                  active ? cn(t.soft, "ring-2", t.ring) : "bg-card text-muted-foreground ring-foreground/10 hover:bg-muted hover:text-foreground",
                )}
              >
                <Emoji name={meta.emoji} size={16} decorative />
                {meta.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
