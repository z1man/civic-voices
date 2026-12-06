import Link from "next/link";
import { BadgeCheck, Globe, MapPin, Users } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CATEGORY_META } from "../constants";
import type { Opportunity } from "../queries";
import { ageSummary, formatVerified, hostLabel, needsAdultAt } from "../service";
import { CategoryPill, Pill } from "./badges";
import { ExternalLink } from "./external-link";

/** Listing card for /volunteer: the title opens the details; the website link leaves the site. */
export function OpportunityCard({ listing, age = null, headingLevel = 3 }: { listing: Opportunity; age?: number | null; headingLevel?: 2 | 3 }) {
  const meta = CATEGORY_META[listing.category];
  const t = tone(meta.tone);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const ages = ageSummary(listing) ?? listing.ageRequirement;
  const bringAdult = age !== null && needsAdultAt(listing, age);
  return (
    <article className="group relative isolate flex min-w-0 flex-col rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 transition-shadow duration-200 hover:shadow-md motion-reduce:transition-none sm:p-6">
      <span aria-hidden className={cn("pointer-events-none absolute inset-x-0 top-0 -z-10 h-24 rounded-t-2xl opacity-80", t.gradient)} />
      <div className="flex items-start justify-between gap-3">
        <CategoryPill category={listing.category} />
        <Emoji
          name={meta.emoji}
          size={44}
          decorative
          className="-mt-1 -mr-1 rotate-6 drop-shadow-[0_6px_8px_rgb(16_40_63/0.14)] transition-transform duration-300 group-hover:rotate-0 motion-reduce:transition-none"
        />
      </div>
      <p className="mt-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{listing.org}</p>
      <Heading className="mt-1 font-display text-xl leading-snug font-semibold tracking-tight">
        <Link
          href={`/volunteer/${listing.id}`}
          className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-2xl after:content-[''] group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
        >
          {listing.title}
        </Link>
      </Heading>
      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{listing.description}</p>
      <dl className="mt-4 grid gap-1.5 text-sm">
        <div className="flex items-start gap-2">
          <dt className="mt-0.5 shrink-0">
            <Users aria-hidden className={cn("size-4", t.text)} />
            <span className="sr-only">Ages</span>
          </dt>
          <dd className="line-clamp-2 min-w-0">{ages}</dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="mt-0.5 shrink-0">
            <MapPin aria-hidden className={cn("size-4", t.text)} />
            <span className="sr-only">Where</span>
          </dt>
          <dd className="line-clamp-1 min-w-0">{listing.location}</dd>
        </div>
        <div className="flex items-start gap-2 text-muted-foreground">
          <dt className="mt-0.5 shrink-0">
            <BadgeCheck aria-hidden className="size-4 text-leaf-ink" />
            <span className="sr-only">Checked</span>
          </dt>
          <dd className="min-w-0">Verified {formatVerified(listing.verifiedAt)}</dd>
        </div>
      </dl>
      {bringAdult && (
        <p className="mt-3">
          <Pill tone="sun">
            <Users aria-hidden className="size-3.5" />
            At {age}, bring an adult
          </Pill>
        </p>
      )}
      <div aria-hidden className="min-h-5 flex-1" />
      <div className="flex items-center gap-2 border-t border-border/70 pt-4 text-sm">
        <Globe aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <ExternalLink
          href={listing.url}
          className="relative z-10 inline-flex min-h-8 min-w-0 items-center gap-1 rounded-md font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="sr-only">{listing.org} website: </span>
          <span className="truncate">{hostLabel(listing.url)}</span>
        </ExternalLink>
      </div>
    </article>
  );
}
