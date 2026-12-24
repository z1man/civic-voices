import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { EmojiName } from "@/lib/emoji";
import type { Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type HubSectionProps = {
  /** Anchor + accessible name source (`${id}-title`). Use your module id, e.g. "learn-continue". */
  id: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Adds a "See all" style link beside the title. */
  href?: string;
  linkLabel?: string;
  /** Extra header actions (shown before the link). */
  actions?: React.ReactNode;
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
  /** @deprecated Ignored. The dashboard keeps one quiet heading per section. */
  eyebrow?: React.ReactNode;
  /** @deprecated Ignored. */
  emoji?: EmojiName | (string & {});
  /** @deprecated Ignored. */
  tone?: Tone;
};

/**
 * The building block of the hub dashboard (and the pattern for widgets from other modules): a titled section with
 * an optional "See all" link on the same line, also on phones. Server Component.
 *
 *   <HubSection id="learn-continue" title="Pick up where you left off" href="/learn" linkLabel="All courses">
 *     <HubCard>…</HubCard>
 *   </HubSection>
 */
export function HubSection({ id, title, description, href, linkLabel = "See all", actions, className, contentClassName, children }: HubSectionProps) {
  const headingId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={headingId} className={cn("min-w-0 scroll-mt-24", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={headingId} className="min-w-0 text-xl tracking-tight sm:text-2xl">
          {title}
        </h2>
        {(actions || href) && (
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            {href && (
              <Button asChild variant="ghost" size="sm" className="-mr-2 text-muted-foreground hover:text-foreground">
                <Link href={href}>
                  {linkLabel}
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>
      {description && <p className="-mt-2 mb-4 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      <div className={contentClassName}>{children}</div>
    </section>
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
      <Skeleton className="mb-4 h-7 w-56 max-w-[70%]" />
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
