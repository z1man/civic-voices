import { ExternalLink as ExternalLinkIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Screen-reader note for links that leave the club site. */
export function LeavingSiteNote() {
  return <span className="sr-only"> (opens the organization&apos;s website in a new tab — you are leaving Civic Voices)</span>;
}

/**
 * A link to an organization's own website: new tab, no referrer, an external-link icon and a
 * screen-reader note that it leaves Civic Voices. Style it like a button with `buttonVariants`.
 */
export function ExternalLink({ href, children, className, iconClassName }: { href: string; children: React.ReactNode; className?: string; iconClassName?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
      <ExternalLinkIcon aria-hidden data-icon="inline-end" className={cn("size-3.5 shrink-0", iconClassName)} />
      <LeavingSiteNote />
    </a>
  );
}
