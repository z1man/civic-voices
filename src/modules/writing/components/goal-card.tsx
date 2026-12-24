"use client";

import { useId, useState } from "react";
import { Check, PenLine, SlidersHorizontal } from "lucide-react";
import { ProgressRing } from "@/components/shared/progress-ring";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { GENRE_META, WRITING_GENRES, WRITING_LIMITS, type WritingGenre } from "../constants";
import { goalMessage, goalProgress, timeLabel } from "../service";
import type { DraftText } from "../types";

const PRESETS = [150, 300, 500, 800];

type GoalProps = { genre: WritingGenre; words: number; target: number | null; onChange: (change: Partial<DraftText>) => void };

function GoalForm({ genre, target, onChange }: Omit<GoalProps, "words">) {
  const id = useId();
  const [typed, setTyped] = useState(target ? String(target) : "");
  const value = Number(typed);
  const valid = typed === "" || (Number.isInteger(value) && value >= WRITING_LIMITS.targetMin && value <= WRITING_LIMITS.targetMax);

  function setGoal(next: string) {
    setTyped(next);
    const goal = Number(next);
    if (next === "") onChange({ wordTarget: null });
    else if (Number.isInteger(goal) && goal >= WRITING_LIMITS.targetMin && goal <= WRITING_LIMITS.targetMax) onChange({ wordTarget: goal });
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor={`${id}-goal`}>Word goal</Label>
        <Input
          id={`${id}-goal`}
          type="number"
          inputMode="numeric"
          min={WRITING_LIMITS.targetMin}
          max={WRITING_LIMITS.targetMax}
          step={10}
          value={typed}
          placeholder="No goal"
          onChange={(event) => setGoal(event.target.value)}
          aria-invalid={valid ? undefined : true}
          aria-describedby={`${id}-goal-hint`}
        />
        <p id={`${id}-goal-hint`} role={valid ? undefined : "alert"} className={cn("text-xs", valid ? "text-muted-foreground" : "font-medium text-destructive")}>
          From {WRITING_LIMITS.targetMin} to {WRITING_LIMITS.targetMax.toLocaleString("en-US")} words. Leave it empty for no goal.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <Button key={preset} type="button" size="sm" variant={target === preset ? "secondary" : "outline"} aria-pressed={target === preset} onClick={() => setGoal(String(preset))}>
              {preset}
            </Button>
          ))}
          <Button type="button" size="sm" variant={target === null ? "secondary" : "outline"} aria-pressed={target === null} onClick={() => setGoal("")}>
            No goal
          </Button>
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-genre`}>Kind of writing</Label>
        <NativeSelect id={`${id}-genre`} value={genre} className="w-full" onChange={(event) => onChange({ genre: event.target.value as WritingGenre })}>
          {WRITING_GENRES.map((option) => (
            <NativeSelectOption key={option} value={option}>
              {GENRE_META[option].label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p className="text-xs text-muted-foreground">Changes the tips, and what readers are asked to look for.</p>
      </div>
    </div>
  );
}

/** "240 of 400 words" with a ring that fills up. Encouraging at every length, and quiet about going over. */
export function GoalCard({ genre, words, target, onChange }: GoalProps) {
  const { percent, reached } = goalProgress(words, target);
  const time = timeLabel(genre, words);
  return (
    <section aria-label="Word goal" className="rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8">
      <div className="flex items-center gap-4">
        <ProgressRing value={target ? words : 0} max={target ?? 1} size={64} thickness={6} tone={reached ? "leaf" : "berry"} animate={false} label="Progress toward your word goal" decorative={!target}>
          {reached ? <Check aria-hidden className="size-6 text-leaf-ink" /> : percent === null ? <PenLine aria-hidden className="size-5 text-muted-foreground" /> : `${percent}%`}
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl leading-tight font-semibold tabular-nums">
            {words.toLocaleString("en-US")}{" "}
            <span className="font-sans text-sm font-normal tracking-normal text-muted-foreground">
              {target ? `of ${plural(target, "word")}` : words === 1 ? "word" : "words"}
            </span>
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">{goalMessage(words, target)}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/70 pt-2">
        <p className="text-xs text-muted-foreground">{time ?? GENRE_META[genre].label}</p>
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="sm" className="-mr-1.5 text-muted-foreground">
              <SlidersHorizontal aria-hidden data-icon="inline-start" />
              Change goal
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" aria-label="Goal and kind of writing" className="w-80 max-w-[calc(100vw-2rem)]">
            <GoalForm genre={genre} target={target} onChange={onChange} />
          </PopoverContent>
        </Popover>
      </div>
    </section>
  );
}
