import Link from "next/link";
import { ArrowRight, LibraryBig } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { plural } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { CollectionSummary } from "../queries";

/** A curated reading list on the library page. */
export function CollectionCard({ collection }: { collection: Omit<CollectionSummary, "published"> }) {
  const t = tone(collection.tone);
  return (
    <article className="group relative isolate flex h-full items-start gap-4 overflow-hidden rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-shadow duration-200 hover:shadow-md motion-reduce:transition-none sm:p-5">
      <span aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 opacity-70", t.gradient)} />
      <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-xl", t.softBg)}>
        <Emoji name={collection.emoji} size={36} decorative />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-lg leading-snug font-semibold tracking-tight">
          <Link
            href={`/resources/collections/${collection.slug}`}
            className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
          >
            {collection.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{collection.description}</p>
        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-foreground/75">
          <LibraryBig aria-hidden className="size-3.5" />
          {plural(collection.itemCount, "resource")}
          <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </p>
      </div>
    </article>
  );
}
