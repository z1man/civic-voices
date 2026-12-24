import { MessageCircleQuestion, Sparkles, Sprout, type LucideIcon } from "lucide-react";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { REVIEW_FIELDS, type ReviewField } from "../constants";

export const REVIEW_ICONS: Record<ReviewField, LucideIcon> = { glow: Sparkles, grow: Sprout, question: MessageCircleQuestion };

/** The three parts of one review: what works, what to try next, and a question. */
export function ReviewParts({ review, compact = false, className }: { review: Record<ReviewField, string>; compact?: boolean; className?: string }) {
  return (
    <dl className={cn("grid", compact ? "gap-3" : "gap-4", className)}>
      {REVIEW_FIELDS.map((field) => {
        const Icon = REVIEW_ICONS[field.name];
        const tone = toneClasses(field.tone);
        return (
          <div key={field.name} className="relative min-w-0 pl-10">
            <dt className={cn("text-xs font-semibold", tone.text)}>
              <span aria-hidden className={cn("absolute top-0.5 left-0 grid size-7 place-items-center rounded-lg", tone.soft)}>
                <Icon className="size-4" />
              </span>
              {field.label} <span className="font-normal text-muted-foreground">· {field.received}</span>
            </dt>
            <dd className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-line">{review[field.name]}</dd>
          </div>
        );
      })}
    </dl>
  );
}
