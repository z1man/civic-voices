import { Emoji } from "@/components/shared/emoji";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";

const SIZES = {
  thumb: { box: "size-11 rounded-xl", emoji: 28, pattern: false },
  tile: { box: "size-16 rounded-2xl", emoji: 42, pattern: false },
  card: { box: "h-40 w-full", emoji: 80, pattern: true },
  banner: { box: "h-44 w-full sm:h-52", emoji: 96, pattern: true },
  feature: { box: "h-56 w-full sm:h-72 md:h-full md:min-h-[22rem]", emoji: 120, pattern: true },
  hero: { box: "size-36 rounded-[2rem] sm:size-44 md:size-56", emoji: 104, pattern: true },
} as const;

export type CoverArtSize = keyof typeof SIZES;

/**
 * A post's cover: its Fluent emoji on a soft tone panel (no photos — students never upload images).
 * Decorative: the title next to it says what the post is about.
 */
export function CoverArt({
  emoji,
  tone,
  size = "card",
  priority = false,
  className,
  children,
}: {
  emoji: string;
  tone: string;
  size?: CoverArtSize;
  priority?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const s = SIZES[size];
  const t = toneClasses(tone);
  return (
    <div aria-hidden className={cn("relative grid shrink-0 place-items-center overflow-hidden", t.softBg, s.box, className)}>
      {s.pattern && <div className="pattern-dots pattern-fade absolute inset-0 opacity-70" />}
      {s.pattern && <div className={cn("absolute -right-10 -bottom-16 size-48 rounded-full opacity-60 blur-2xl", t.tint)} />}
      <Emoji
        name={emoji}
        size={s.emoji}
        decorative
        priority={priority}
        className={cn(
          "relative",
          s.pattern &&
            "rotate-6 drop-shadow-[0_14px_16px_rgb(16_40_63/0.18)] transition-transform duration-500 ease-out group-hover:rotate-0 group-hover:scale-105",
        )}
      />
      {children}
    </div>
  );
}
