import { ChapterLabel } from "@/components/shared/chapter-label";
import type { Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type SectionProps = Omit<React.HTMLAttributes<HTMLElement>, "title"> & {
  /** Section heading (rendered as h2 by default, in the display face). */
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Small uppercase label above the title. */
  eyebrow?: React.ReactNode;
  /** Numbered chapter label above the title, e.g. { number: 1, label: "Write" }. Replaces `eyebrow`. */
  chapter?: { number: number | string; label: React.ReactNode; tone?: Tone };
  /** Right-aligned header actions (links, buttons). */
  actions?: React.ReactNode;
  /** Heading level. Default 2. */
  level?: 2 | 3;
  /** Classes for the content wrapper below the header. */
  contentClassName?: string;
};

/**
 * A titled block of a page with consistent spacing. Pass `id` to make it linkable (the heading gets
 * `${id}-title` and labels the section).
 *
 *   <Section id="next-up" title="Next up" description="Your upcoming meetings" actions={<Button…/>}>
 *     …
 *   </Section>
 */
export function Section({
  title,
  description,
  eyebrow,
  chapter,
  actions,
  level = 2,
  id,
  className,
  contentClassName,
  children,
  ...props
}: SectionProps) {
  const Heading = level === 2 ? "h2" : "h3";
  const headingId = id && title ? `${id}-title` : undefined;
  const hasHeader = Boolean(title || description || eyebrow || chapter || actions);

  return (
    <section id={id} aria-labelledby={headingId} className={cn("scroll-mt-24", className)} {...props}>
      {hasHeader && (
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            {chapter ? (
              <ChapterLabel number={chapter.number} label={chapter.label} tone={chapter.tone} />
            ) : eyebrow ? (
              <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">{eyebrow}</p>
            ) : null}
            {title && (
              <Heading
                id={headingId}
                className={cn(
                  "font-display font-semibold tracking-tight",
                  level === 2 ? "text-xl sm:text-2xl" : "text-lg sm:text-xl",
                )}
              >
                {title}
              </Heading>
            )}
            {description && <p className="max-w-2xl text-sm text-muted-foreground sm:text-[0.9375rem]">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={contentClassName}>{children}</div>
    </section>
  );
}
