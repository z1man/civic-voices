"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { BLOG_LIMITS, BLOG_TAGS, type BlogTagId } from "../constants";

/** Up to three topics from the fixed list (native checkboxes styled as chips). */
export function TopicPicker({
  value,
  onChange,
  disabled,
  error,
}: {
  value: BlogTagId[];
  onChange: (tags: BlogTagId[]) => void;
  disabled?: boolean;
  error?: string;
}) {
  const id = useId();
  const full = value.length >= BLOG_LIMITS.tags;
  return (
    <fieldset className="grid gap-2.5" aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}>
      <legend className="text-sm font-semibold">Topics</legend>
      <p id={`${id}-hint`} className="-mt-1 text-xs text-muted-foreground" aria-live="polite">
        {full ? `That's ${BLOG_LIMITS.tags} — unselect one to pick another.` : `Pick up to ${BLOG_LIMITS.tags} so readers can find your post.`}
      </p>
      <div className="flex flex-wrap gap-2">
        {BLOG_TAGS.map((tag) => {
          const checked = value.includes(tag.id);
          const locked = !checked && full;
          return (
            <label
              key={tag.id}
              className={cn(
                "relative inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium ring-1 transition-colors select-none",
                "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                checked ? "bg-primary/10 text-foreground ring-primary/60" : "bg-card text-muted-foreground ring-foreground/12 hover:bg-muted hover:text-foreground",
                (locked || disabled) && "cursor-not-allowed opacity-50 hover:bg-card",
              )}
            >
              <input
                type="checkbox"
                name="tags"
                value={tag.id}
                checked={checked}
                disabled={disabled || locked}
                onChange={(event) =>
                  onChange(event.target.checked ? [...value, tag.id].slice(0, BLOG_LIMITS.tags) : value.filter((current) => current !== tag.id))
                }
                className="sr-only"
              />
              {checked && <Check aria-hidden className="size-3.5 text-primary" strokeWidth={3} />}
              {tag.label}
            </label>
          );
        })}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
