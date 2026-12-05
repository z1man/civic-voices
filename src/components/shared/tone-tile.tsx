import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import type { EmojiName } from "@/lib/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/modules/registry";

export type ToneTileProps = {
  /** Fill title/description/emoji/tone/href from a registry item (explicit props win). */
  item?: Pick<NavItem, "href" | "label" | "description" | "emoji" | "tone">;
  href?: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  emoji?: EmojiName | (string & {});
  tone?: Tone;
  /** Small pill in the top-left corner, e.g. "New" or "3 due". */
  badge?: React.ReactNode;
  /** Footer line, e.g. "4 lessons · 20 min". */
  meta?: React.ReactNode;
  /** `sm` compact launcher, `md` default, `lg` feature tile. */
  size?: "sm" | "md" | "lg";
  className?: string;
};

const SIZES = {
  sm: { pad: "p-4", emoji: 40, title: "text-base", minH: "min-h-28" },
  md: { pad: "p-5", emoji: 56, title: "text-lg", minH: "min-h-40" },
  lg: { pad: "p-6 sm:p-7", emoji: 76, title: "text-xl sm:text-2xl", minH: "min-h-52" },
} as const;

/**
 * Module / activity launcher tile — toned wash, big 3D emoji, display title. The whole tile is a link.
 *
 *   {APP_NAV.filter((i) => i.group === "play").map((i) => <ToneTile key={i.href} item={i} />)}
 *   <ToneTile href="/arcade/snake" title="Snake" emoji="snake" tone="leaf" badge="New" />
 */
export function ToneTile({ item, href, title, description, emoji, tone, badge, meta, size = "md", className }: ToneTileProps) {
  const s = SIZES[size];
  const resolvedHref = href ?? item?.href ?? "#";
  const resolvedTone = tone ?? item?.tone ?? "teal";
  const resolvedEmoji = emoji ?? item?.emoji;
  const t = toneClasses(resolvedTone);

  return (
    <Link
      href={resolvedHref}
      data-slot="tone-tile"
      className={cn(
        "group/tile relative isolate flex flex-col justify-between overflow-hidden rounded-xl bg-card text-card-foreground shadow-xs ring-1 ring-foreground/8",
        "transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md",
        "outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        s.pad,
        s.minH,
        className,
      )}
    >
      <span aria-hidden className={cn("absolute inset-0 -z-10", t.gradient)} />
      <span
        aria-hidden
        className={cn(
          "absolute -right-8 -bottom-10 -z-10 size-36 rounded-full opacity-60 transition-transform duration-500 group-hover/tile:scale-110",
          t.softBg,
        )}
      />
      <div className="flex items-start justify-between gap-3">
        {badge ? (
          <span className={cn("rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold tracking-wide uppercase", t.strong)}>
            {badge}
          </span>
        ) : (
          <span />
        )}
        {resolvedEmoji && (
          <Emoji
            name={resolvedEmoji}
            size={s.emoji}
            decorative
            className="-mt-1 -mr-1 rotate-6 drop-shadow-[0_6px_8px_rgb(16_40_63/0.14)] transition-transform duration-300 ease-out group-hover/tile:rotate-0 group-hover/tile:scale-105"
          />
        )}
      </div>
      <div className="mt-3 space-y-1">
        <h3 className={cn("flex items-center gap-1.5 font-display font-semibold tracking-tight", s.title)}>
          {title ?? item?.label}
          <ArrowUpRight
            aria-hidden
            className={cn(
              "size-4 shrink-0 opacity-0 transition-all duration-200 group-hover/tile:translate-x-0.5 group-hover/tile:-translate-y-0.5 group-hover/tile:opacity-100 group-focus-visible/tile:opacity-100",
              t.text,
            )}
          />
        </h3>
        {(description ?? item?.description) && (
          <p className={cn("text-muted-foreground", size === "sm" ? "line-clamp-2 text-xs" : "line-clamp-3 text-sm")}>
            {description ?? item?.description}
          </p>
        )}
        {meta && <p className={cn("pt-1 text-xs font-medium", t.text)}>{meta}</p>}
      </div>
    </Link>
  );
}
