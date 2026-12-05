/**
 * Tone helper — maps the tone names used by the module registry (`NavItem.tone`), the arcade catalog
 * (`GameMeta.tone`) and avatars (`AvatarColor`) to ready-made Tailwind class sets that work in light and
 * dark mode. Client-safe.
 *
 *   import { tone } from "@/lib/tones";
 *   const t = tone(item.tone);
 *   <span className={cn("rounded-full px-2", t.soft)}>Leaf</span>
 *
 * Every class string below is a literal so Tailwind can detect it — never build tone classes with
 * template strings (`bg-${name}`) in your own code; use this helper instead.
 */

export const TONES = ["teal", "coral", "sun", "leaf", "sky", "grape", "berry", "ink"] as const;
export type Tone = (typeof TONES)[number];

export const TONE_LABELS: Record<Tone, string> = {
  teal: "Teal",
  coral: "Coral",
  sun: "Sun",
  leaf: "Leaf",
  sky: "Sky",
  grape: "Grape",
  berry: "Berry",
  ink: "Ink",
};

export type ToneClasses = {
  /** Tinted surface + readable text (chips, emoji tiles, callouts). */
  soft: string;
  /** Tinted surface only. */
  softBg: string;
  /** Opaque mid-tint surface (avatars, selected swatches) — a step stronger than `softBg`. */
  tint: string;
  /** Solid surface with its paired foreground (counters, solid badges, primary-ish buttons). */
  strong: string;
  /** Accessible text/icon color for this tone on background, card and soft surfaces. */
  text: string;
  /** Decorative fill (bars, dots, swatches). Not for text backgrounds. */
  fill: string;
  /** Sets `color` to the decorative tone so SVGs can use `currentColor` (`stroke-current`). */
  stroke: string;
  /** Tone-tinted border color (pair with `border`). */
  border: string;
  /** Tone-tinted ring color (pair with `ring-1`/`ring-2`). */
  ring: string;
  /** Soft diagonal wash for tiles and hero cards (pair with `bg-card` underneath if needed). */
  gradient: string;
  /** Hover state for interactive soft surfaces. */
  hover: string;
  /** Raw CSS color value, e.g. for `style={{ "--hl-color": t.cssVar }}`. */
  cssVar: string;
};

const TONE_CLASSES: Record<Tone, ToneClasses> = {
  teal: {
    soft: "bg-teal-soft text-teal-ink",
    softBg: "bg-teal-soft",
    tint: "bg-[color-mix(in_oklab,var(--teal)_26%,var(--card))]",
    strong: "bg-teal-strong text-on-teal",
    text: "text-teal-ink",
    fill: "bg-teal",
    stroke: "text-teal",
    border: "border-teal/30",
    ring: "ring-teal/40",
    gradient: "bg-linear-to-br from-teal-soft via-teal-soft/50 to-transparent",
    hover: "hover:bg-teal/15",
    cssVar: "var(--teal)",
  },
  coral: {
    soft: "bg-coral-soft text-coral-ink",
    softBg: "bg-coral-soft",
    tint: "bg-[color-mix(in_oklab,var(--coral)_30%,var(--card))]",
    strong: "bg-coral-strong text-on-coral",
    text: "text-coral-ink",
    fill: "bg-coral",
    stroke: "text-coral",
    border: "border-coral/35",
    ring: "ring-coral/45",
    gradient: "bg-linear-to-br from-coral-soft via-coral-soft/50 to-transparent",
    hover: "hover:bg-coral/15",
    cssVar: "var(--coral)",
  },
  sun: {
    soft: "bg-sun-soft text-sun-ink",
    softBg: "bg-sun-soft",
    tint: "bg-[color-mix(in_oklab,var(--sun)_42%,var(--card))]",
    strong: "bg-sun-strong text-on-sun",
    text: "text-sun-ink",
    fill: "bg-sun",
    stroke: "text-sun",
    border: "border-sun/60",
    ring: "ring-sun/70",
    gradient: "bg-linear-to-br from-sun-soft via-sun-soft/50 to-transparent",
    hover: "hover:bg-sun/25",
    cssVar: "var(--sun)",
  },
  leaf: {
    soft: "bg-leaf-soft text-leaf-ink",
    softBg: "bg-leaf-soft",
    tint: "bg-[color-mix(in_oklab,var(--leaf)_28%,var(--card))]",
    strong: "bg-leaf-strong text-on-leaf",
    text: "text-leaf-ink",
    fill: "bg-leaf",
    stroke: "text-leaf",
    border: "border-leaf/35",
    ring: "ring-leaf/45",
    gradient: "bg-linear-to-br from-leaf-soft via-leaf-soft/50 to-transparent",
    hover: "hover:bg-leaf/15",
    cssVar: "var(--leaf)",
  },
  sky: {
    soft: "bg-sky-soft text-sky-ink",
    softBg: "bg-sky-soft",
    tint: "bg-[color-mix(in_oklab,var(--sky)_30%,var(--card))]",
    strong: "bg-sky-strong text-on-sky",
    text: "text-sky-ink",
    fill: "bg-sky",
    stroke: "text-sky",
    border: "border-sky/40",
    ring: "ring-sky/50",
    gradient: "bg-linear-to-br from-sky-soft via-sky-soft/50 to-transparent",
    hover: "hover:bg-sky/15",
    cssVar: "var(--sky)",
  },
  grape: {
    soft: "bg-grape-soft text-grape-ink",
    softBg: "bg-grape-soft",
    tint: "bg-[color-mix(in_oklab,var(--grape)_26%,var(--card))]",
    strong: "bg-grape-strong text-on-grape",
    text: "text-grape-ink",
    fill: "bg-grape",
    stroke: "text-grape",
    border: "border-grape/35",
    ring: "ring-grape/45",
    gradient: "bg-linear-to-br from-grape-soft via-grape-soft/50 to-transparent",
    hover: "hover:bg-grape/15",
    cssVar: "var(--grape)",
  },
  berry: {
    soft: "bg-berry-soft text-berry-ink",
    softBg: "bg-berry-soft",
    tint: "bg-[color-mix(in_oklab,var(--berry)_26%,var(--card))]",
    strong: "bg-berry-strong text-on-berry",
    text: "text-berry-ink",
    fill: "bg-berry",
    stroke: "text-berry",
    border: "border-berry/35",
    ring: "ring-berry/45",
    gradient: "bg-linear-to-br from-berry-soft via-berry-soft/50 to-transparent",
    hover: "hover:bg-berry/15",
    cssVar: "var(--berry)",
  },
  ink: {
    soft: "bg-ink-soft text-foreground",
    softBg: "bg-ink-soft",
    tint: "bg-[color-mix(in_oklab,var(--ink)_18%,var(--card))]",
    strong: "bg-ink-strong text-on-ink",
    text: "text-foreground",
    fill: "bg-ink",
    stroke: "text-ink",
    border: "border-ink/25",
    ring: "ring-ink/35",
    gradient: "bg-linear-to-br from-ink-soft via-ink-soft/50 to-transparent",
    hover: "hover:bg-ink/10",
    cssVar: "var(--ink)",
  },
};

export function isTone(value: unknown): value is Tone {
  return typeof value === "string" && (TONES as readonly string[]).includes(value);
}

/** Class sets for a tone name. Unknown/empty names fall back to `fallback` (teal). */
export function tone(name?: string | null, fallback: Tone = "teal"): ToneClasses {
  return TONE_CLASSES[isTone(name) ? name : fallback];
}

/** Deterministic tone for list items without one (e.g. charts, tags): cycles through the palette. */
export function toneAt(index: number): Tone {
  const palette: Tone[] = ["teal", "coral", "sun", "sky", "grape", "leaf", "berry"];
  return palette[((index % palette.length) + palette.length) % palette.length];
}
