import { Emoji } from "@/components/shared/emoji";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type PolicyTocItem = { id: string; title: string };

/** Two-column policy layout: sticky "On this page" navigation + readable content column. */
export function PolicyLayout({ toc, children, aside }: { toc: PolicyTocItem[]; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <nav aria-label="On this page" className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 lg:bg-transparent lg:p-0 lg:shadow-none lg:ring-0">
          <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">On this page</p>
          <ol className="mt-3 grid grid-cols-1 gap-0.5 sm:grid-cols-2 lg:grid-cols-1">
            {toc.map((item, i) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="flex items-baseline gap-2.5 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <span className="font-display text-xs text-coral-ink tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  {item.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {aside && <div className="mt-6 hidden lg:block">{aside}</div>}
      </div>
      <div className="min-w-0 max-w-3xl space-y-14 sm:space-y-16">{children}</div>
    </div>
  );
}

export type PolicySectionProps = {
  id: string;
  number: number;
  title: string;
  emoji?: string;
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
};

/** A numbered policy section with a chapter label, display heading, and prose-styled body. */
export function PolicySection({ id, number, title, emoji, tone = "teal", children, className }: PolicySectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("scroll-mt-24", className)}>
      <div className="flex items-start gap-4">
        {emoji && (
          <span aria-hidden className={cn("mt-1 grid size-12 shrink-0 place-items-center rounded-2xl", toneClasses(tone).softBg)}>
            <Emoji name={emoji} size={30} decorative />
          </span>
        )}
        <div className="min-w-0">
          <p aria-hidden className={cn("font-display text-sm font-semibold tabular-nums", toneClasses(tone === "ink" ? "coral" : tone).text)}>
            {String(number).padStart(2, "0")}
          </p>
          <h2 id={`${id}-title`} className="mt-0.5 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h2>
        </div>
      </div>
      <div className="mt-5 space-y-4 text-base leading-relaxed text-pretty text-foreground/85 [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:decoration-primary/30 [&_a]:underline-offset-4 [&_a:hover]:decoration-primary [&_strong]:font-semibold [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}

/** Bulleted list styled for policy pages (coral dots). */
export function PolicyList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="relative pl-6">
          <span aria-hidden className="absolute top-[0.7em] left-1 size-1.5 rounded-full bg-coral" />
          {item}
        </li>
      ))}
    </ul>
  );
}
