import { ListTree } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { CLUB } from "@/config/club";
import type { HeadingLink } from "@/lib/text";
import { cn } from "@/lib/utils";
import { KIND_META, TOPIC_META } from "../constants";
import type { ResourceDetail } from "../queries";

export const SHEET_ID = "resource-text";

/**
 * Templates are Markdown tables: empty cells become boxes to write in, on screen and (taller) on paper. In print
 * the members' shell disappears and the text is dark on white whatever the theme.
 */
const SHEET_CSS = `
.resource-sheet table { border: 1px solid var(--border); border-radius: 0.5rem; }
.resource-sheet :is(th, td) { border: 1px solid var(--border); overflow-wrap: break-word; }
.resource-sheet :is(th, td):first-child { border-left: 0; }
.resource-sheet :is(th, td):last-child { border-right: 0; }
.resource-sheet tr:last-child td { border-bottom: 0; }
.resource-sheet thead tr:first-child th { border-top: 0; }
.resource-sheet td:empty { min-width: 7.5rem; height: 2.9rem; background: color-mix(in oklab, var(--muted) 35%, transparent); }
.resource-sheet table:not(:has(tr > :nth-child(3))) { display: table; }
.resource-sheet table:has(tr > :nth-child(3)) :is(th, td):first-child { min-width: 8.5rem; }
.resource-sheet tr > :first-child:nth-last-child(2) { width: 38%; }
.resource-sheet input[type="checkbox"]:not(:checked) {
  appearance: none; width: 0.95em; height: 0.95em; border: 1.5px solid var(--muted-foreground); border-radius: 0.2em; opacity: 0.8;
}
@media (width >= 40rem) { .resource-sheet table { display: table; } }
@media print {
  @page { size: letter portrait; margin: 0.6in; }
  html, body { background: white !important; }
  .skip-link, [data-slot=sidebar], [data-slot=sidebar-gap], [data-slot=sidebar-container],
  [data-slot=app-inset] > header, [data-slot=app-inset] > [role=region], [data-sonner-toaster] { display: none !important; }
  [data-slot=sidebar-wrapper], [data-slot=app-inset], #main-content {
    display: block !important; min-height: 0 !important; padding: 0 !important; margin: 0 !important;
    max-width: none !important; background: white !important;
  }
  .resource-sheet {
    color-scheme: light;
    --foreground: #10283f; --muted-foreground: #46586a; --border: #a9b4be; --muted: #eef1f3; --teal-ink: #0f5d5d;
    padding: 0 !important; box-shadow: none !important; background: white !important; color: #10283f; font-size: 10.5pt;
  }
  .resource-sheet .prose-civic { font-size: 10.5pt; line-height: 1.5; }
  .resource-sheet table { display: table; border-radius: 0; }
  .resource-sheet td:empty { height: 0.5in; background: none; }
  .resource-sheet tr, .resource-sheet li, .resource-sheet blockquote { break-inside: avoid; }
  .resource-sheet :is(h2, h3, h4) { break-after: avoid; }
  .resource-sheet a[href^="http"]::after { content: " (" attr(href) ")"; font-size: 0.85em; color: #46586a; overflow-wrap: anywhere; }
}`;

/** A guide or template written here, laid out for reading, printing and copying. */
export function ResourceSheet({ item }: { item: Pick<ResourceDetail, "title" | "description" | "body" | "kind" | "topic" | "author"> }) {
  return (
    <>
      <style>{SHEET_CSS}</style>
      <article aria-label={item.title} className="resource-sheet rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-8">
        <header className="mb-6 hidden border-b border-foreground/20 pb-4 print:block">
          <p className="text-xs font-semibold tracking-[0.12em] uppercase">
            {CLUB.name} · {KIND_META[item.kind].label} · {TOPIC_META[item.topic].label}
          </p>
          <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight">{item.title}</p>
          <p className="mt-1.5">{item.description}</p>
          {item.author && <p className="mt-1.5">Shared by {item.author.displayName}</p>}
        </header>
        <div id={SHEET_ID}>
          <Markdown source={item.body} headingIds className="[&_:is(h2,h3,h4)]:scroll-mt-24" />
        </div>
      </article>
    </>
  );
}

function HeadingList({ headings }: { headings: HeadingLink[] }) {
  return (
    <ol className="grid gap-0.5 border-l border-border">
      {headings.map((heading) => (
        <li key={heading.id}>
          <a
            href={`#${heading.id}`}
            className={cn(
              "-ml-px block rounded-r-md border-l-2 border-transparent py-1.5 pr-2 text-sm leading-snug text-muted-foreground outline-none hover:border-primary/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              heading.level === 1 ? "pl-3" : "pl-6",
            )}
          >
            {heading.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

/** "On this page": a list beside the text on wide screens, folded above it on small ones. */
export function SheetContents({ headings, variant }: { headings: HeadingLink[]; variant: "aside" | "inline" }) {
  if (headings.length < 3) return null;
  if (variant === "aside") {
    return (
      <nav aria-label="On this page" className="hidden lg:block">
        <p className="mb-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">On this page</p>
        <HeadingList headings={headings} />
      </nav>
    );
  }
  return (
    <details className="group mb-4 rounded-xl bg-card px-4 shadow-xs ring-1 ring-foreground/8 lg:hidden print:hidden">
      <summary className="-mx-4 flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl px-4 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <ListTree aria-hidden className="size-4 text-muted-foreground" />
        On this page
        <span className="ml-auto text-xs font-medium text-muted-foreground group-open:hidden">{headings.length} parts</span>
      </summary>
      <nav aria-label="On this page" className="pb-4">
        <HeadingList headings={headings} />
      </nav>
    </details>
  );
}
