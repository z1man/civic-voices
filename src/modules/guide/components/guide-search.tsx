"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseSearchQuery } from "@/lib/search/types";
import { plural } from "@/lib/text";
import { matchEntries, type GuideEntry } from "../match";
import type { ChapterId } from "../types";

const SHOWN = 8;

/** Finds a task while someone types. `chapters` are the reader's own, which come first. */
export function GuideSearch({ entries, chapters }: { entries: GuideEntry[]; chapters: ChapterId[] }) {
  const [text, setText] = useState("");
  const inputId = useId();
  const query = parseSearchQuery(text);
  const found = query ? matchEntries(entries, query, chapters) : [];

  return (
    <div role="search" className="w-full max-w-2xl">
      <div className="relative">
        <label htmlFor={inputId} className="sr-only">
          Search the guide
        </label>
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={inputId}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="What do you want to do?"
          autoComplete="off"
          maxLength={80}
          className="h-13 rounded-full bg-card pr-12 pl-12 text-base shadow-sm"
        />
        {text && (
          <Button type="button" variant="ghost" size="icon-sm" className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full" onClick={() => setText("")}>
            <X aria-hidden />
            <span className="sr-only">Clear search</span>
          </Button>
        )}
      </div>
      <p role="status" className="sr-only">
        {query ? `${plural(found.length, "result")}` : ""}
      </p>
      {query && (
        <div className="mt-3 overflow-hidden rounded-2xl bg-card shadow-md ring-1 ring-foreground/8">
          {found.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">
              Nothing in the guide matches <span className="font-medium text-foreground">“{query.phrase}”</span>. Try another word, such as “class” or “password”.
            </p>
          ) : (
            <ul className="divide-y divide-border/70">
              {found.slice(0, SHOWN).map((entry) => (
                <li key={entry.href}>
                  <Link href={entry.href} className="group/hit flex items-center gap-3 px-4 py-3 outline-none hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                    <Emoji name={entry.emoji} size={26} decorative className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{entry.title}</span>
                      <span className="block text-sm text-muted-foreground">{entry.context}</span>
                    </span>
                    <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/hit:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {found.length > SHOWN && (
            <p className="border-t border-border/70 px-5 py-2.5 text-sm text-muted-foreground">{plural(found.length - SHOWN, "more result")}. Add a word to narrow it down.</p>
          )}
        </div>
      )}
    </div>
  );
}
