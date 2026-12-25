import Link from "next/link";
import { ArrowUpRight, Flag } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import type { ModerationItem } from "@/lib/moderation/types";
import { countWords, plural, readableText } from "@/lib/text";
import { cn } from "@/lib/utils";
import { humanizeType } from "../../service";

export function flagLabel(flag: string): string {
  return flag in TEXT_FLAG_LABELS ? TEXT_FLAG_LABELS[flag as TextFlag] : humanizeType(flag);
}

/** Longer than this, the text starts folded with a clear way to read all of it before deciding. */
const FOLD_AT = 420;

export function PreviewText({ text: written }: { text: string }) {
  const style = "text-sm break-words whitespace-pre-line text-foreground/85";
  const text = readableText(written);
  if (text.length <= FOLD_AT) return <p className={cn("mt-1", style)}>{text}</p>;
  return (
    <details className="group/text mt-1">
      <summary className="cursor-pointer list-none rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className={cn("line-clamp-4 group-open/text:hidden", style)}>{text}</span>
        <span className="mt-1.5 inline-block text-sm font-semibold text-primary group-open/text:hidden">Read all of it before you decide ({plural(countWords(text), "word")})</span>
        <span className="hidden text-sm font-semibold text-primary group-open/text:inline">Show less</span>
      </summary>
      <p className={cn("mt-1.5", style)}>{text}</p>
    </details>
  );
}

/** Read-only preview of a piece of member content (queue items and reported content). */
export function ContentPreview({
  item,
  sourceLabel,
  showStatus = false,
  className,
}: {
  item: ModerationItem;
  sourceLabel: string;
  showStatus?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
        <span className="rounded-full bg-teal-soft px-2 py-0.5 font-semibold text-teal-ink">{sourceLabel}</span>
        {showStatus && <StatusBadge status={item.status} />}
        <span>
          by <span className="font-medium text-foreground">{item.authorName || "a member"}</span>
        </span>
        <span aria-hidden>·</span>
        <RelativeTime date={item.createdAt} />
      </div>
      <p className="mt-2 text-base leading-snug font-semibold break-words text-foreground">{item.title || "Untitled"}</p>
      {(item.fullText ?? item.excerpt) && <PreviewText text={item.fullText ?? item.excerpt} />}
      {item.flags && item.flags.length > 0 && (
        <ul aria-label="Automatic flags" className="mt-2.5 flex flex-wrap gap-1.5">
          {item.flags.map((flag) => (
            <li
              key={flag}
              className="inline-flex items-center gap-1 rounded-full bg-coral-soft px-2 py-0.5 text-xs font-semibold text-coral-ink ring-1 ring-coral/30 ring-inset"
            >
              <Flag aria-hidden className="size-3" />
              {flagLabel(flag)}
            </li>
          ))}
        </ul>
      )}
      {item.href && (
        <Link
          href={item.href}
          target="_blank"
          className="mt-2.5 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          View in context
          <ArrowUpRight aria-hidden className="size-3.5" />
          <span className="sr-only">(opens in a new tab)</span>
        </Link>
      )}
    </div>
  );
}
