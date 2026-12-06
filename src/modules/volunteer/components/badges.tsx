import { CircleCheck, CircleX, Clock3 } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { tone, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CATEGORY_META, LOG_STATUS_META, type LogStatus, type OpportunityCategory } from "../constants";

const pill = "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ring-1";

/** Category chip with its Fluent emoji (decorative: the label says the same). */
export function CategoryPill({ category, className }: { category: OpportunityCategory; className?: string }) {
  const meta = CATEGORY_META[category];
  const t = tone(meta.tone);
  return (
    <span className={cn(pill, t.soft, t.ring, className)}>
      <Emoji name={meta.emoji} size={14} decorative />
      {meta.label}
    </span>
  );
}

const STATUS_ICONS = { pending: Clock3, approved: CircleCheck, rejected: CircleX } as const;

/** Review status of a log entry: icon + text, never color alone. */
export function LogStatusPill({ status, className }: { status: LogStatus; className?: string }) {
  const meta = LOG_STATUS_META[status];
  const t = tone(meta.tone);
  const Icon = STATUS_ICONS[status];
  return (
    <span data-status={status} className={cn(pill, t.soft, t.ring, className)}>
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {meta.label}
    </span>
  );
}

/** A small toned pill for extra facts ("+25 XP", "Archived", "Content file"). */
export function Pill({ tone: name, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const t = tone(name);
  return <span className={cn(pill, t.soft, t.ring, className)}>{children}</span>;
}
