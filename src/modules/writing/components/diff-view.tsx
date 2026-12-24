import { cn } from "@/lib/utils";
import { diffWords, summarizeDiff } from "../diff";

/** Two texts as one, with additions underlined and removals struck through (never color alone). */
export function DiffView({ before, after, className }: { before: string; after: string; className?: string }) {
  const parts = diffWords(before, after);
  const { added, removed } = summarizeDiff(parts);
  if (parts.every((part) => part.type === "same")) {
    return <p className={cn("text-sm text-muted-foreground", className)}>No differences: both texts say the same.</p>;
  }
  return (
    <div className={className}>
      <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
        <span>
          <ins className="rounded-sm bg-leaf-soft px-1 text-leaf-ink decoration-2 underline-offset-2">Added</ins> {added} {added === 1 ? "word" : "words"}
        </span>
        <span>
          <del className="rounded-sm bg-coral-soft px-1 text-coral-ink">Removed</del> {removed} {removed === 1 ? "word" : "words"}
        </span>
      </p>
      <div className="text-[0.9375rem] leading-relaxed break-words whitespace-pre-wrap">
        {parts.map((part, index) =>
          part.type === "added" ? (
            <ins key={index} className="rounded-sm bg-leaf-soft text-leaf-ink decoration-2 underline-offset-2">
              {part.text}
            </ins>
          ) : part.type === "removed" ? (
            <del key={index} className="rounded-sm bg-coral-soft text-coral-ink">
              {part.text}
            </del>
          ) : (
            <span key={index}>{part.text}</span>
          ),
        )}
      </div>
    </div>
  );
}
