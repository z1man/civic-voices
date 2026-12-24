"use client";

import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { WRITING_LIMITS } from "../constants";

const TYPE = "col-start-1 row-start-1 min-h-0 w-full px-1 py-1.5 font-display text-2xl leading-tight font-semibold tracking-tight break-words whitespace-pre-wrap sm:text-3xl md:text-3xl";
const PLACEHOLDER = "Give it a title";

/** The title of a piece. Long titles wrap instead of disappearing at the edge, and Enter goes on to the text. */
export function TitleField({ value, disabled, onChange, onEnter }: { value: string; disabled?: boolean; onChange: (title: string) => void; onEnter: () => void }) {
  return (
    <div className="grid">
      {/* An invisible copy in the same grid cell gives the field its height, in every browser. */}
      <div aria-hidden className={cn(TYPE, "invisible border border-transparent")}>
        {value || PLACEHOLDER}{" "}
      </div>
      <Textarea
        name="title"
        aria-label="Title"
        rows={1}
        value={value}
        disabled={disabled}
        maxLength={WRITING_LIMITS.title}
        placeholder={PLACEHOLDER}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value.replace(/\s*\n\s*/g, " "))}
        onKeyDown={(event) => {
          // Enter also confirms a word in Chinese, Japanese and Korean keyboards.
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onEnter();
        }}
        className={cn(TYPE, "resize-none overflow-hidden border-transparent bg-transparent shadow-none hover:border-border focus-visible:bg-card dark:bg-transparent")}
      />
    </div>
  );
}
