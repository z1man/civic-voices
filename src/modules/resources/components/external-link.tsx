import { ExternalLink as ExternalLinkIcon } from "lucide-react";

/** A link to another site: new tab, no referrer, no endorsement for search engines, and announced as a new tab. */
export function ExternalLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={className}>
      {children}
      <ExternalLinkIcon aria-hidden data-icon="inline-end" className="size-3.5 shrink-0" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
