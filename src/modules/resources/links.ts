import "server-only";
import renderMarkdown, { defaultUrlTransform } from "react-markdown";
import { markdownOptions } from "@/components/shared/markdown-options";
import { normalizeUrl } from "./service";

/** Stands in for this site. Nobody can register the domain, so no real link matches it. */
const SITE = "https://base.invalid";

/** Where an address leads, or null when it stays on this site (`/learn/…`, `#steps`, footnotes). */
function outsideTarget(href: string): string | null {
  // An address with a scheme is read on its own: "https:example.org" is another site on an http page, but a path on an https one.
  const url = URL.canParse(href) ? new URL(href) : URL.canParse(href, SITE) ? new URL(href, SITE) : null;
  if (!url) return href;
  return url.origin === SITE ? null : (normalizeUrl(url.href) ?? url.href);
}

/**
 * Everywhere outside this site that a guide leads. The addresses come from the options `<Markdown>` renders with, so
 * whatever becomes a link on the page counts: `//example.org`, `http:example.org`, escapes, entities and references too.
 */
function outsideLinks(markdown: string): Set<string> {
  const targets = new Set<string>();
  renderMarkdown({
    ...markdownOptions(markdown),
    urlTransform: (address) => {
      const href = defaultUrlTransform(address);
      const target = href ? outsideTarget(href) : null;
      if (target) targets.add(target);
      return href;
    },
  });
  return targets;
}

/** True when an edited guide leads somewhere outside this site that its last version didn't. */
export function addsLink(before: string, after: string): boolean {
  if (before === after) return false;
  try {
    const known = outsideLinks(before);
    return [...outsideLinks(after)].some((target) => !known.has(target));
  } catch {
    // What can't be read here needs a second person.
    return true;
  }
}
