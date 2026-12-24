import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CALENDAR_KIND_META, type CalendarItem } from "@/lib/calendar/types";
import { relativeDay } from "@/lib/dates";
import { clubDateTime, clubDayKey } from "@/lib/time";
import { HubCard } from "@/modules/hub/components/hub-section";
import { itemsByDay } from "../service";
import { CalendarRow } from "./calendar-row";

const MAX_ITEMS = 6;

/** The next seven days on the hub: everything to attend and everything due, grouped by day. */
export function YourWeek({ items, next, now }: { items: CalendarItem[]; next: CalendarItem | null; now: Date }) {
  if (items.length === 0) {
    return (
      <HubCard className="flex flex-col items-start gap-3">
        <p className="text-[0.9375rem] font-semibold">Nothing planned for the next seven days</p>
        <p className="text-sm text-muted-foreground">
          {next ? (
            <>
              Next on your calendar: <span className="font-medium text-foreground">{next.title}</span>, {relativeDay(next.startsAt, now)}.
            </>
          ) : (
            "Classes, events, and due dates show up here as soon as they're planned."
          )}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/learn">
            Use the time for a lesson
            <ArrowRight aria-hidden data-icon="inline-end" />
          </Link>
        </Button>
      </HubCard>
    );
  }
  const shown = items.slice(0, MAX_ITEMS);
  // Something that started before today and is still going on is listed from today.
  const today = clubDayKey(now);
  const days = [...itemsByDay(shown)].filter(([day]) => day >= today).sort(([a], [b]) => a.localeCompare(b));
  return (
    <HubCard className="p-0">
      {days.map(([day, dayItems]) => (
        <div key={day} className="border-b border-border/70 last:border-b-0">
          <h3 className="bg-muted/40 px-4 py-2 font-sans text-xs font-semibold tracking-normal text-muted-foreground sm:px-5">
            {relativeDay(clubDateTime(day, "12:00"), now)}
          </h3>
          <ul className="divide-y divide-border/60">
            {dayItems.map((item) => (
              <CalendarRow key={item.key} item={item} day={day} now={now} compact />
            ))}
          </ul>
        </div>
      ))}
      {items.length > shown.length && (
        <Link
          href="/hub/calendar?view=list"
          className="flex h-11 items-center justify-center gap-1.5 text-sm font-semibold text-primary outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          {items.length - shown.length} more this week
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      )}
    </HubCard>
  );
}

/** A slim banner while something the member can attend is in progress. */
export function HappeningNow({ item }: { item: CalendarItem }) {
  return (
    <section aria-label={`Happening now: ${item.title}`} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-leaf-soft px-4 py-3.5 ring-1 ring-leaf/30 sm:px-5">
      <span aria-hidden className="relative flex size-2.5">
        <span className="absolute inline-flex size-full rounded-full bg-leaf opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2.5 rounded-full bg-leaf" />
      </span>
      <p className="min-w-0 flex-1 text-[0.9375rem]">
        <span className="font-semibold text-leaf-ink">Happening now</span>
        <span className="mx-2 text-muted-foreground" aria-hidden>
          ·
        </span>
        <span className="font-semibold">{item.title}</span>
        {item.detail && <span className="text-muted-foreground"> · {item.detail}</span>}
      </p>
      <Button asChild size="sm">
        <Link href={item.href}>
          Open {CALENDAR_KIND_META[item.kind].label.toLowerCase()}
          <ArrowRight aria-hidden data-icon="inline-end" />
        </Link>
      </Button>
    </section>
  );
}
