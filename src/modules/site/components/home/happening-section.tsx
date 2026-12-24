import Link from "next/link";
import { ArrowRight, Clock, MapPin } from "lucide-react";
import { Container } from "@/components/shared/container";
import { DateTile } from "@/components/shared/date-tile";
import { Button } from "@/components/ui/button";
import { formatClub } from "@/lib/time";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CATEGORY_META } from "@/modules/announcements/constants";
import type { PublicNewsItem } from "@/modules/announcements/queries";
import { newsPath } from "@/modules/announcements/service";
import { EVENT_KIND_META } from "@/modules/events/constants";
import type { PublicEventSummary } from "@/modules/events/public";
import { eventDay, eventHours, publicHref } from "@/modules/events/service";
import { Reveal } from "../reveal";
import { SiteHeading } from "../site-heading";

const LINK = "outline-none after:absolute after:inset-0 group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset";
const PANEL = "h-full overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8";
const ROW = "group relative p-5 transition-colors focus-within:bg-muted/40 hover:bg-muted/40 sm:p-6";

function placeText(event: PublicEventSummary): string {
  if (event.location) return event.location;
  return event.format === "online" ? "Online" : "Location shared with members";
}

function EventRow({ event }: { event: PublicEventSummary }) {
  return (
    <li className={cn(ROW, "flex items-start gap-4 sm:gap-5")}>
      <DateTile date={event.startsAt} tone={event.tone} />
      <div className="min-w-0">
        <p className={cn("text-xs font-semibold", tone(event.tone).text)}>{EVENT_KIND_META[event.kind].label}</p>
        <h4 className="mt-1 font-display text-xl leading-snug font-semibold tracking-tight text-balance break-words">
          <Link href={publicHref(event.slug)} className={LINK}>
            {event.title}
          </Link>
        </h4>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock aria-hidden className="size-3.5 shrink-0" />
            {eventDay(event, "long")}, {eventHours(event)}
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <MapPin aria-hidden className="size-3.5 shrink-0" />
            {placeText(event)}
          </span>
        </p>
      </div>
    </li>
  );
}

function NewsRow({ item }: { item: PublicNewsItem }) {
  const meta = CATEGORY_META[item.category];
  return (
    <li className={ROW}>
      <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
        <span className={cn("font-semibold", tone(meta.tone).text)}>{meta.label}</span>
        <span aria-hidden>·</span>
        <time dateTime={item.publishedAt.toISOString()}>{formatClub(item.publishedAt, "MMMM d, yyyy")}</time>
      </p>
      <h4 className="mt-1 font-display text-lg leading-snug font-semibold tracking-tight text-balance break-words">
        <Link href={newsPath(item.slug)} className={LINK}>
          {item.title}
        </Link>
      </h4>
      {item.summary && <p className="mt-1 line-clamp-2 text-[0.9375rem] break-words text-muted-foreground">{item.summary}</p>}
    </li>
  );
}

function Column({ title, href, linkLabel, children }: { title: string; href: string; linkLabel: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-display text-xl font-semibold tracking-tight">{title}</h3>
        <Button asChild variant="ghost" size="sm" className="rounded-full">
          <Link href={href}>
            {linkLabel}
            <ArrowRight aria-hidden data-icon="inline-end" />
          </Link>
        </Button>
      </div>
      <ul className={cn(PANEL, "divide-y divide-border/70")}>{children}</ul>
    </div>
  );
}

/** Upcoming public events beside the latest club news. Renders only what exists; nothing at all when both are empty. */
export function HappeningSection({ events, news }: { events: PublicEventSummary[]; news: PublicNewsItem[] }) {
  if (events.length === 0 && news.length === 0) return null;
  const both = events.length > 0 && news.length > 0;
  return (
    <section aria-labelledby="happening-title" id="happening">
      <Container className="py-20 sm:py-28">
        <SiteHeading
          id="happening-title"
          eyebrow="What's happening"
          tone="coral"
          title={both ? "Events and news" : events.length > 0 ? "Coming up" : "Club news"}
          description="Open events, announcements, and dates worth knowing about."
        />
        <Reveal>
          <div className={cn("grid grid-cols-1 gap-8", both && "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-6")}>
            {events.length > 0 && (
              <Column title="Upcoming events" href="/events" linkLabel="All events">
                {events.map((event) => (
                  <EventRow key={event.slug} event={event} />
                ))}
              </Column>
            )}
            {news.length > 0 && (
              <Column title="Latest news" href="/news" linkLabel="All news">
                {news.map((item) => (
                  <NewsRow key={item.slug} item={item} />
                ))}
              </Column>
            )}
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
