import Image from "next/image";
import { getEmoji, type EmojiName } from "@/lib/emoji";
import { cn } from "@/lib/utils";

export type EmojiProps = {
  /** Key from the Fluent Emoji manifest (`@/lib/emoji`), e.g. "carrot". Unknown keys render as text. */
  name: EmojiName | (string & {});
  /** Rendered width/height in px. Default 32. Assets are 160px, so they stay crisp up to ~80px on 2× screens. */
  size?: number;
  /** Hide from assistive tech (use when nearby text already says the same thing). */
  decorative?: boolean;
  /** Accessible label. Defaults to the manifest label (e.g. "carrot"). Ignored when `decorative`. */
  label?: string;
  /** Load eagerly with high priority (above-the-fold hero art). */
  priority?: boolean;
  className?: string;
};

const ASCII = /^[\x20-\x7e]*$/;
/** Nearly black pictures, which would disappear on a dark page. */
const LIGHTER_IN_THE_DARK: ReadonlySet<string> = new Set(["busts"]);

/**
 * A Microsoft Fluent Emoji 3D image (MIT). Server- and client-safe.
 *
 *   <Emoji name="carrot" size={40} />                 // announced as "carrot"
 *   <Emoji name="trophy" size={24} decorative />      // next to a visible "Achievements" label
 */
export function Emoji({ name, size = 32, decorative = false, label, priority = false, className }: EmojiProps) {
  const asset = getEmoji(name);

  if (!asset) {
    const isKey = ASCII.test(name);
    if (isKey && process.env.NODE_ENV !== "production") {
      console.warn(`[Emoji] Unknown emoji key "${name}". Valid keys live in src/lib/emoji-manifest.ts.`);
    }
    return (
      <span
        role={decorative ? undefined : "img"}
        aria-hidden={decorative || undefined}
        aria-label={decorative ? undefined : (label ?? name)}
        className={cn("inline-flex shrink-0 items-center justify-center leading-none select-none", className)}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.82) }}
      >
        {isKey ? "✨" : name}
      </span>
    );
  }

  return (
    <Image
      src={asset.src}
      alt={decorative ? "" : (label ?? asset.label)}
      aria-hidden={decorative || undefined}
      width={size}
      height={size}
      unoptimized
      draggable={false}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      className={cn("inline-block shrink-0 object-contain select-none", LIGHTER_IN_THE_DARK.has(name) && "dark:brightness-[5.5] dark:saturate-[0.35]", className)}
    />
  );
}
