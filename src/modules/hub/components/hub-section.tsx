import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { EmojiName } from "@/lib/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type HubSectionProps = {
  /** Anchor + accessible name source (`${id}-title`). Use your module id, e.g. "learn-continue". */
  id: string;
  title: React.ReactNode;
  /** Small uppercase label above the title, e.g. "Keep learning". */
  eyebrow?: React.ReactNode;
  /** Fluent emoji shown before the eyebrow (decorative). */
  emoji?: EmojiName | (string & {});
  /** Accent for the eyebrow emoji tile. */
  tone?: Tone;
  description?: React.ReactNode;
  /** Adds a "See all" style link in the header. */
  href?: string;
  linkLabel?: string;
  /** Extra header actions (shown before the link). */
  actions?: React.ReactNode;
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
};

/**
 * The building block of the hub dashboard (and the pattern for widgets from other modules): a
 * titled section with an optional emoji eyebrow and a "See all" link. Server Component.
 *
 *   <HubSection id="learn-continue" eyebrow="Keep learning" emoji="graduation-cap" tone="teal"
 *     title="Pick up where you left off" href="/learn" linkLabel="All courses">
 *     <HubCard>…</HubCard>
 *   </HubSection>
 */
export function HubSection({
  id,
  title,
  eyebrow,
  emoji,
  tone = "teal",
  description,
  href,
  linkLabel = "See all",
  actions,
  className,
  contentClassName,
  children,
}: HubSectionProps) {
  const t = toneClasses(tone);
  const eyebrowContent =
    eyebrow && emoji ? (
      <span className="inline-flex items-center gap-2">
        <span aria-hidden className={cn("grid size-6 place-items-center rounded-md", t.softBg)}>
          <Emoji name={emoji} size={16} decorative />
        </span>
        {eyebrow}
      </span>
    ) : (
      eyebrow
    );

  const headerActions =
    actions || href ? (
      <>
        {actions}
        {href && (
          <Button asChild variant="ghost" size="sm" className="-mr-2 text-muted-foreground hover:text-foreground">
            <Link href={href}>
              {linkLabel}
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        )}
      </>
    ) : undefined;

  return (
    <Section
      id={id}
      title={title}
      eyebrow={eyebrowContent}
      description={description}
      actions={headerActions}
      className={cn("min-w-0", className)}
      contentClassName={contentClassName}
    >
      {children}
    </Section>
  );
}

/** The standard hub card surface (`rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8`). */
export function HubCard({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="hub-card"
      className={cn("relative overflow-hidden rounded-xl bg-card p-5 text-card-foreground shadow-xs ring-1 ring-foreground/8", className)}
      {...props}
    >
      {children}
    </div>
  );
}

/** Placeholder with the shape of a HubSection — Suspense fallback for slow widgets and loading.tsx. */
export function HubSectionSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("min-w-0", className)}>
      <div className="mb-5 space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-6 w-56 max-w-[70%]" />
      </div>
      <div className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="size-10 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
