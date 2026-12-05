import type { LucideIcon } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import type { EmojiName } from "@/lib/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type EmptyStateProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Fluent emoji key for the illustration (preferred). */
  emoji?: EmojiName | (string & {});
  /** Lucide icon when an emoji would feel too playful (admin screens). */
  icon?: LucideIcon;
  /** Accent for the illustration disc. Default teal. */
  tone?: Tone;
  /** Primary call to action (usually a <Button>). */
  action?: React.ReactNode;
  /** Secondary action shown next to the primary one. */
  secondaryAction?: React.ReactNode;
  /** `sm` for inline panels/cards, `md` default, `lg` for whole-page empties. */
  size?: "sm" | "md" | "lg";
  /** `dashed` (default) draws a dashed card, `card` a solid card, `plain` no frame. */
  variant?: "dashed" | "card" | "plain";
  /** Heading level for the title. Default 2 (3 inside sections, 1 for whole-page states like errors). */
  level?: 1 | 2 | 3;
  className?: string;
  /** Extra content under the actions (tips, links). */
  children?: React.ReactNode;
};

const SIZES = {
  sm: { pad: "px-5 py-8", disc: "size-16", emoji: 40, title: "text-base", desc: "text-sm" },
  md: { pad: "px-6 py-12 sm:py-14", disc: "size-24", emoji: 60, title: "text-xl", desc: "text-[0.9375rem]" },
  lg: { pad: "px-6 py-16 sm:py-20", disc: "size-32", emoji: 80, title: "text-2xl sm:text-[1.75rem]", desc: "text-base" },
} as const;

/**
 * Friendly, illustrated empty state. Every list or panel that can be empty should use one, with a
 * sentence that explains what will appear here and (when possible) an action to get started.
 *
 *   <EmptyState emoji="speech-balloon" title="No threads yet"
 *     description="Start the first conversation — kind, curious questions welcome."
 *     action={<Button asChild><Link href="/forum/new">Start a thread</Link></Button>} />
 */
export function EmptyState({
  title,
  description,
  emoji,
  icon: Icon,
  tone = "teal",
  action,
  secondaryAction,
  size = "md",
  variant = "dashed",
  level = 2,
  className,
  children,
}: EmptyStateProps) {
  const s = SIZES[size];
  const t = toneClasses(tone);
  const Heading = level === 1 ? "h1" : level === 2 ? "h2" : "h3";

  return (
    <div
      data-slot="empty-state"
      className={cn(
        "relative flex w-full flex-col items-center overflow-hidden text-center",
        s.pad,
        variant === "dashed" && "rounded-xl border border-dashed border-border bg-card/40",
        variant === "card" && "rounded-xl bg-card shadow-xs ring-1 ring-foreground/8",
        className,
      )}
    >
      {(emoji || Icon) && (
        <div className="relative mb-5 grid place-items-center">
          <div aria-hidden className="pattern-dots pattern-fade absolute -inset-10 opacity-80" />
          <div
            aria-hidden
            className={cn(
              "relative grid place-items-center rounded-full ring-8 ring-background/60 dark:ring-background/40",
              t.softBg,
              s.disc,
            )}
          >
            {emoji ? (
              <Emoji name={emoji} size={s.emoji} decorative className="animate-float [--float-rotate:-4deg]" />
            ) : Icon ? (
              <Icon className={cn("size-1/2", t.text)} strokeWidth={1.5} />
            ) : null}
          </div>
        </div>
      )}
      <Heading className={cn("relative font-display font-semibold tracking-tight text-balance", s.title)}>{title}</Heading>
      {description && (
        <p className={cn("relative mt-2 max-w-md text-balance text-muted-foreground", s.desc)}>{description}</p>
      )}
      {(action || secondaryAction) && (
        <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
      {children && <div className="relative mt-5 text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}
