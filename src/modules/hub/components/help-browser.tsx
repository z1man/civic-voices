"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { ArrowRight, BookOpen, Search, X } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CLUB } from "@/config/club";
import { SEARCH_MIN } from "@/lib/search/types";
import { meaningfulWords } from "@/lib/search/words";
import { plural } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { topicMatches, type HelpGroup, type HelpTopic } from "../help";

const anchor = (id: string) => `help-${id}`;
const LINK = "inline-flex items-center gap-1 font-semibold text-primary no-underline! underline-offset-4 hover:underline!";

function Topic({ topic }: { topic: HelpTopic }) {
  return (
    <AccordionItem value={topic.id} id={anchor(topic.id)} className="scroll-mt-24 border-border/70 px-5 last:border-b-0 sm:px-6">
      <AccordionTrigger className="gap-4 py-4 text-base leading-snug font-semibold hover:no-underline">{topic.question}</AccordionTrigger>
      <AccordionContent className="pb-5">
        <Markdown source={topic.answer} size="sm" className="max-w-2xl" />
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          {topic.links?.map((link) => (
            <Link key={link.href} href={link.href} className={LINK}>
              {link.label}
              <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          ))}
          <Link href={`/guide/${topic.guide}`} className={LINK}>
            <BookOpen aria-hidden className="size-3.5" />
            Step by step
            <span className="sr-only">: {topic.question}</span>
          </Link>
        </p>
      </AccordionContent>
    </AccordionItem>
  );
}

/**
 * Help topics in collapsible groups with an instant filter. `topic` (from `?topic=`, e.g. a search result) starts
 * open and in view.
 */
export function HelpBrowser({ groups, topic, canAsk }: { groups: HelpGroup[]; topic: string | null; canAsk: boolean }) {
  const [filter, setFilter] = useState("");
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const inputId = useId();

  useEffect(() => {
    if (topic) document.getElementById(anchor(topic))?.scrollIntoView({ block: "center" });
  }, [topic]);

  const terms = filter.trim().length < SEARCH_MIN ? [] : meaningfulWords(filter);
  const shown = groups
    .map((group) => ({ ...group, topics: terms.length ? group.topics.filter((item) => topicMatches(item, terms)) : group.topics }))
    .filter((group) => group.topics.length > 0);
  const found = shown.reduce((sum, group) => sum + group.topics.length, 0);
  // A few matches are worth reading right away; anything the reader opened or closed stays that way.
  const isOpen = (id: string) => toggled[id] ?? (id === topic || (terms.length > 0 && found <= 3));

  return (
    <div className="min-w-0">
      <div role="search" className="relative">
        <label htmlFor={inputId} className="sr-only">
          Search help
        </label>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={inputId}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="What do you want to do?"
          autoComplete="off"
          maxLength={80}
          className="h-12 rounded-full bg-card pr-12 pl-11 text-base"
        />
        {filter && (
          <Button type="button" variant="ghost" size="icon-sm" className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full" onClick={() => setFilter("")}>
            <X aria-hidden />
            <span className="sr-only">Clear search</span>
          </Button>
        )}
      </div>
      <p role="status" className={cn("mt-3 text-sm text-muted-foreground", terms.length === 0 && "sr-only")}>
        {terms.length > 0 ? `${plural(found, "answer")} found` : ""}
      </p>

      {shown.length === 0 ? (
        <EmptyState
          className="mt-6"
          emoji="thinking-face"
          tone="sky"
          title="No answer for that yet"
          description={canAsk ? "Try other words, ask the club in Q&A, or send us feedback so we can add it." : `Try other words, look in the user guide, or ask ${CLUB.advisor.name}.`}
          action={
            <Button asChild>
              <Link href={canAsk ? "/qa/ask" : "/guide"}>{canAsk ? "Ask a question" : "Open the user guide"}</Link>
            </Button>
          }
        />
      ) : (
        <div className="mt-8 space-y-10">
          {shown.map((group) => (
            <section key={group.id} aria-labelledby={`help-group-${group.id}`}>
              <h2 id={`help-group-${group.id}`} className="flex items-center gap-3 font-display text-2xl font-semibold tracking-tight">
                <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone(group.tone).softBg)}>
                  <Emoji name={group.emoji} size={26} decorative />
                </span>
                {group.title}
              </h2>
              <Accordion
                type="multiple"
                value={group.topics.map((item) => item.id).filter(isOpen)}
                onValueChange={(open) => setToggled((before) => ({ ...before, ...Object.fromEntries(group.topics.map((item) => [item.id, open.includes(item.id)])) }))}
                className="mt-4 overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8"
              >
                {group.topics.map((item) => (
                  <Topic key={item.id} topic={item} />
                ))}
              </Accordion>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
