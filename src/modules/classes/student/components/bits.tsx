import type { LucideIcon } from "lucide-react";
import { ExternalLink } from "lucide-react";
import { urlHost } from "@/lib/text";
import { cn } from "@/lib/utils";

/** The card surface most class panels share. */
export const PANEL = "rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8";

/** Separates facts on one line. The space before it does not break, so no line starts with a dot. */
export const DOT = "\u00A0· ";

/** One row of a facts list: an icon for sighted readers, a label for everyone. */
export function Fact({
  icon: Icon,
  label,
  chips = false,
  children,
}: {
  icon: LucideIcon;
  label: string;
  /** The value is avatars, which are taller than a line of text. */
  chips?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <dt className={cn("shrink-0", chips ? "mt-2" : "mt-0.5")}>
        <Icon aria-hidden className="size-4 text-muted-foreground" />
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0 leading-snug">{children}</dd>
    </div>
  );
}

/** A link that leaves Civic Voices: new tab, no referrer, and the host name said out loud. */
export function OutsideLink({ href, children, className }: { href: string; children?: React.ReactNode; className?: string }) {
  const host = urlHost(href);
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children ?? host}
      <ExternalLink aria-hidden data-icon="inline-end" className="size-3.5 shrink-0" />
      <span className="sr-only"> (opens {host} in a new tab)</span>
    </a>
  );
}

const NOTICE_TONES = {
  info: "bg-sky-soft ring-sky/30 [&>svg]:text-sky-ink",
  warning: "bg-sun-soft ring-sun/50 [&>svg]:text-sun-ink",
  stop: "bg-coral-soft ring-coral/30 [&>svg]:text-coral-ink",
  quiet: "bg-muted/60 ring-foreground/8 [&>svg]:text-muted-foreground",
} as const;

/** A calm message about the page: why something isn't possible, or what changed. */
export function Notice({
  icon: Icon,
  title,
  children,
  kind = "quiet",
  action,
  className,
}: {
  icon: LucideIcon;
  title: React.ReactNode;
  children?: React.ReactNode;
  kind?: keyof typeof NOTICE_TONES;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div role="note" className={cn("flex items-start gap-3 rounded-xl px-4 py-3.5 text-sm ring-1", NOTICE_TONES[kind], className)}>
      <Icon aria-hidden className="mt-0.5 size-4.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {children && <div className="mt-0.5 text-muted-foreground">{children}</div>}
        {action && <div className="mt-3 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
