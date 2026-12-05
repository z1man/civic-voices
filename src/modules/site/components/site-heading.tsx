import { ChapterLabel } from "@/components/shared/chapter-label";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type SiteHeadingProps = {
  /** Used for `aria-labelledby` on the section (`${id}`). */
  id: string;
  title: React.ReactNode;
  eyebrow?: React.ReactNode;
  chapter?: { number: number | string; label: React.ReactNode; tone?: Tone };
  description?: React.ReactNode;
  /** Right-aligned links/buttons (wrap below on mobile). */
  actions?: React.ReactNode;
  align?: "start" | "center";
  /** Eyebrow color. Default coral. */
  tone?: Tone;
  className?: string;
};

/** Large editorial section heading for public pages (h2 in the display face). */
export function SiteHeading({ id, title, eyebrow, chapter, description, actions, align = "start", tone = "coral", className }: SiteHeadingProps) {
  const centered = align === "center";
  return (
    <div
      className={cn(
        "mb-10 flex flex-col gap-5 sm:mb-12",
        centered ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={cn("min-w-0 space-y-3", centered ? "max-w-3xl" : "max-w-2xl")}>
        {chapter ? (
          <ChapterLabel number={chapter.number} label={chapter.label} tone={chapter.tone ?? tone} />
        ) : eyebrow ? (
          <p className={cn("text-xs font-semibold tracking-[0.16em] uppercase", toneClasses(tone).text)}>{eyebrow}</p>
        ) : null}
        <h2 id={id} className="font-display text-[2rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-[2.5rem] lg:text-5xl">
          {title}
        </h2>
        {description && <p className="text-base text-pretty text-muted-foreground sm:text-lg">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
