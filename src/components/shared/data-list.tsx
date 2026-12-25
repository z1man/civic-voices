import Link from "next/link";
import { Emoji } from "@/components/shared/emoji";
import type { EmojiName } from "@/lib/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type DataListProps = React.HTMLAttributes<HTMLUListElement> & {
  /** `card` (default) frames the list; `plain` is just dividers. */
  variant?: "card" | "plain";
};

/**
 * Consistent list rows for feeds, tables-lite and queues. Compose with `<DataListItem>`.
 *
 *   <DataList aria-label="Recent threads">
 *     {threads.map((t) => (
 *       <DataListItem key={t.id} href={`/forum/t/${t.id}`} title={t.title} description={t.excerpt}
 *         leading={<UserAvatar avatar={t.author.avatar} size="sm" />}
 *         meta={<><UserChip user={t.author} link={false} size="xs" /> · <RelativeTime date={t.createdAt} /></>}
 *         trailing={t.status !== "published" && <StatusBadge status={t.status} />} />
 *     ))}
 *   </DataList>
 */
export function DataList({ variant = "card", className, ...props }: DataListProps) {
  return (
    <ul
      data-slot="data-list"
      className={cn(
        "divide-y divide-border/70",
        variant === "card" && "overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8",
        className,
      )}
      {...props}
    />
  );
}

export type DataListItemProps = {
  title: React.ReactNode;
  /** Makes the whole row clickable (the title is the link; trailing controls stay clickable). */
  href?: string;
  description?: React.ReactNode;
  /** Small meta row under the title (author chip, time, counts). */
  meta?: React.ReactNode;
  /** Leading visual — an avatar, icon, or use `emoji` for a toned emoji tile. */
  leading?: React.ReactNode;
  emoji?: EmojiName | (string & {});
  tone?: Tone;
  /** Right side: badges, counts, buttons, menus. */
  trailing?: React.ReactNode;
  /** Highlight the row (e.g. unread). */
  active?: boolean;
  className?: string;
};

export function DataListItem({
  title,
  href,
  description,
  meta,
  leading,
  emoji,
  tone = "teal",
  trailing,
  active = false,
  className,
}: DataListItemProps) {
  const t = toneClasses(tone);
  return (
    <li
      data-slot="data-list-item"
      data-active={active || undefined}
      className={cn(
        "group/row relative flex items-start gap-3.5 px-4 py-3.5 transition-colors max-[22.5rem]:flex-wrap sm:gap-4 sm:px-5",
        href && "hover:bg-muted/50 focus-within:bg-muted/50",
        active && "bg-primary/[0.04]",
        className,
      )}
    >
      {active && <span aria-hidden className="absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-primary" />}
      {leading ? (
        <div className="shrink-0 pt-0.5">{leading}</div>
      ) : emoji ? (
        <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg", t.softBg)}>
          <Emoji name={emoji} size={26} decorative />
        </span>
      ) : null}
      <div className="min-w-0 flex-1 max-[22.5rem]:basis-32">
        <p className="text-[0.9375rem] leading-snug font-semibold text-foreground">
          {href ? (
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0 after:content-[''] group-hover/row:underline group-hover/row:decoration-foreground/30 group-hover/row:underline-offset-4 focus-visible:after:rounded-[inherit] focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
            >
              {title}
            </Link>
          ) : (
            title
          )}
        </p>
        {description && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{description}</p>}
        {meta && (
          <div className="relative z-10 mt-1.5 flex w-fit flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
            {meta}
          </div>
        )}
      </div>
      {trailing && <div className="relative z-10 flex shrink-0 items-center gap-2 self-center max-[22.5rem]:ml-auto">{trailing}</div>}
    </li>
  );
}
