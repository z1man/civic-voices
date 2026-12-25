"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, RotateCcw, Shuffle } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Bracketed } from "@/components/shared/speech-bracket";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { plural } from "@/lib/text";
import { TABLE_TOPICS, TOPIC_CATEGORIES, TOPIC_LEVELS, type TableTopic } from "../content";
import { drawTopic } from "../service";

export function TopicDeck() {
  const [category, setCategory] = useState("all");
  const [level, setLevel] = useState("all");
  const [seen, setSeen] = useState<string[]>([]);
  const [current, setCurrent] = useState<TableTopic | null>(null);
  const [notice, setNotice] = useState("");
  const deck = TABLE_TOPICS.filter((topic) => (category === "all" || topic.category === category) && (level === "all" || topic.level === level));
  const remaining = deck.filter((topic) => !seen.includes(topic.id)).length;

  function draw() {
    const topic = drawTopic(deck, seen, Math.random());
    if (!topic) return;
    setCurrent(topic);
    setSeen([...seen, topic.id]);
    setNotice("");
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="topic-category">Choose a category</Label>
          <NativeSelect id="topic-category" className="w-full [&_select]:h-10" value={category}
            onChange={(event) => { setCategory(event.target.value); setCurrent(null); setNotice(""); }}>
            <NativeSelectOption value="all">All categories · {TABLE_TOPICS.length} prompts</NativeSelectOption>
            {Object.entries(TOPIC_CATEGORIES).map(([id, label]) => <NativeSelectOption key={id} value={id}>{label} · {TABLE_TOPICS.filter((topic) => topic.category === id).length}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="topic-level">Choose your stretch</Label>
          <NativeSelect id="topic-level" className="w-full [&_select]:h-10" value={level}
            onChange={(event) => { setLevel(event.target.value); setCurrent(null); setNotice(""); }}>
            <NativeSelectOption value="all">Every level</NativeSelectOption>
            {Object.entries(TOPIC_LEVELS).map(([id, label]) => <NativeSelectOption key={id} value={id}>{label}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">{remaining} of {deck.length} cards left</p>
      </div>
      <div className="relative min-h-72 overflow-hidden rounded-2xl bg-secondary px-5 py-8 text-secondary-foreground sm:px-10 sm:py-12">
        <div aria-hidden className="pattern-lines pattern-fade-b pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative" aria-live="polite" aria-atomic="true">
          {current ? (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-center gap-2">
                <Badge variant="outline">{TOPIC_CATEGORIES[current.category]}</Badge>
                <Badge variant="outline">{TOPIC_LEVELS[current.level]}</Badge>
              </div>
              <Bracketed tone="teal" className="mx-auto block w-fit"><p className="mx-auto max-w-3xl text-center font-display text-2xl leading-snug sm:text-3xl">{current.prompt}</p></Bracketed>
              <p className="text-center text-sm">One clear point. One example. One memorable closing line.</p>
            </div>
          ) : (
            <EmptyState icon={Shuffle} title={remaining ? "A little surprise. A new way to speak." : "You have explored this whole selection."}
              description={remaining ? "Pick a category, draw a card, and give yourself a moment to think. No right answer is required." : "Try another category or reset the deck to revisit your favorites."}
              variant="plain" />
          )}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" size="lg" onClick={draw} disabled={!remaining}><Shuffle aria-hidden />{current ? "Draw another" : "Draw a prompt"}</Button>
        <Button type="button" size="lg" variant="outline" disabled={!seen.length} onClick={() => { setSeen([]); setCurrent(null); setNotice("Deck reset. Every prompt is available again."); }}>
          <RotateCcw aria-hidden />Reset deck
        </Button>
        {current && <Button asChild size="lg" variant="secondary"><Link href={`/speech/timer?topic=${current.id}`}>Try it with the timer<ArrowRight aria-hidden /></Link></Button>}
      </div>
      <p role="status" className="text-center text-sm text-muted-foreground">{notice || `${plural(seen.length, "card")} explored this visit. No repeats until you reset, even when you change categories.`}</p>
      <p className="mx-auto max-w-2xl text-center text-sm leading-relaxed text-muted-foreground">A prompt is an invitation, not a demand. Skip anything you would rather not answer. Use made-up examples instead of sharing personal details.</p>
    </div>
  );
}
