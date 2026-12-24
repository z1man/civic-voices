import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight, LayoutGrid, List } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { requireUser } from "@/lib/auth/session";
import { CALENDAR_KIND_META, CALENDAR_KINDS, type CalendarItem } from "@/lib/calendar/types";
import { addMonths, clubMonthKey, monthLabel, relativeDay } from "@/lib/dates";
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { getSiteOrigin } from "@/modules/admin/queries";
import { CalendarRow } from "@/modules/calendar/components/calendar-row";
import { MonthGrid } from "@/modules/calendar/components/month-grid";
import { listCalendarItems } from "@/modules/calendar/queries";
import { agendaDays, calendarHref, calendarRange, parseCalendarParams, type CalendarParams } from "@/modules/calendar/service";
import { APP_NAV } from "@/modules/registry";

const nav = APP_NAV.find((item) => item.href === "/hub/calendar")!;

export async function generateMetadata({ searchParams }: PageProps<"/hub/calendar">): Promise<Metadata> {
  return { title: `${monthLabel(parseCalendarParams(await searchParams).month)} · Calendar` };
}

function Agenda({ items, params, now, className }: { items: CalendarItem[]; params: CalendarParams; now: Date; className?: string }) {
  const days = agendaDays(items, calendarRange({ ...params, view: "list" }));
  const today = clubDayKey(now);
  if (days.length === 0) {
    const kind = params.kind ? CALENDAR_KIND_META[params.kind].plural.toLowerCase() : null;
    return (
      <EmptyState
        className={className}
        emoji="calendar"
        tone="sky"
        title={kind ? `No ${kind} in ${monthLabel(params.month)}` : `Nothing in ${monthLabel(params.month)}`}
        description={
          kind ? "Show everything to see the rest of the month." : "Meetings, events, your class sessions, and due dates show up here as soon as they're planned."
        }
        action={
          kind ? (
            <Button asChild variant="outline">
              <Link href={calendarHref({ ...params, kind: null }, now)}>Show everything</Link>
            </Button>
          ) : undefined
        }
      />
    );
  }
  return (
    <ol className={cn("space-y-7", className)}>
      {days.map(({ day, items: dayItems }) => {
        const noon = clubDateTime(day, "12:00");
        const near = relativeDay(noon, now);
        return (
          <li key={day} id={`day-${day}`} className="scroll-mt-20">
            <h3 className={cn("mb-2.5 flex items-baseline gap-2 text-base font-semibold", day < today && "text-muted-foreground")}>
              {formatClub(noon, "EEEE, MMMM d")}
              {(near === "Today" || near === "Tomorrow") && (
                <span className="rounded-full bg-primary px-2 py-0.5 font-sans text-[0.6875rem] font-semibold tracking-normal text-primary-foreground">{near}</span>
              )}
            </h3>
            <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
              {dayItems.map((item) => (
                <CalendarRow key={item.key} item={item} day={day} now={now} />
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

export default async function CalendarPage({ searchParams }: PageProps<"/hub/calendar">) {
  const user = await requireUser();
  const now = new Date();
  const params = parseCalendarParams(await searchParams, now);
  const [all, origin] = await Promise.all([listCalendarItems(user, calendarRange({ ...params, view: "month" })), getSiteOrigin()]);
  const items = params.kind ? all.filter((item) => item.kind === params.kind) : all;
  const href = (change: Partial<CalendarParams>) => calendarHref({ ...params, ...change }, now);
  const label = monthLabel(params.month);
  const feed = `${origin}/calendar.ics`;

  return (
    <>
      <PageHeader title={nav.label} description={nav.description} emoji={nav.emoji} tone={nav.tone} />

      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <h2 className="min-w-44 font-display text-2xl font-semibold tracking-tight" aria-live="polite">
          {label}
        </h2>
        <nav aria-label="Change month" className="flex items-center gap-1.5">
          <Button asChild variant="outline" size="icon" aria-label={`Previous month, ${monthLabel(addMonths(params.month, -1))}`}>
            <Link href={href({ month: addMonths(params.month, -1) })} scroll={false}>
              <ChevronLeft aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="outline" aria-disabled={params.month === clubMonthKey(now) || undefined}>
            <Link href={href({ month: clubMonthKey(now) })} scroll={false}>
              Today
            </Link>
          </Button>
          <Button asChild variant="outline" size="icon" aria-label={`Next month, ${monthLabel(addMonths(params.month, 1))}`}>
            <Link href={href({ month: addMonths(params.month, 1) })} scroll={false}>
              <ChevronRight aria-hidden />
            </Link>
          </Button>
        </nav>
        <ButtonGroup aria-label="View" className="ml-auto hidden md:flex">
          {(
            [
              ["month", "Month", LayoutGrid],
              ["list", "List", List],
            ] as const
          ).map(([view, name, Icon]) => (
            <Button key={view} asChild variant={params.view === view ? "secondary" : "outline"}>
              <Link href={href({ view })} scroll={false} aria-current={params.view === view ? "page" : undefined}>
                <Icon aria-hidden data-icon="inline-start" />
                {name}
              </Link>
            </Button>
          ))}
        </ButtonGroup>
      </div>

      <FilterChips
        label="Show on the calendar"
        className="mb-6"
        chips={[
          { label: "Everything", href: href({ kind: null }), active: !params.kind },
          ...CALENDAR_KINDS.map((kind) => ({ label: CALENDAR_KIND_META[kind].plural, href: href({ kind }), active: params.kind === kind })),
        ]}
      />

      {params.view === "month" && (
        <div className="hidden md:block">
          <MonthGrid
            month={params.month}
            label={label}
            items={items}
            today={clubDayKey(now)}
            now={now}
            dayHref={(day) => `${calendarHref({ ...params, view: "list", month: day.slice(0, 7) }, now)}#day-${day}`}
          />
        </div>
      )}
      {/* Phones always get the list: a month grid isn't readable at that width. */}
      <Agenda items={items} params={params} now={now} className={params.view === "month" ? "md:hidden" : undefined} />

      <aside aria-labelledby="subscribe-title" className="mt-12 flex flex-col gap-4 rounded-xl bg-sky-soft p-5 ring-1 ring-sky/25 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 id="subscribe-title" className="text-base font-semibold tracking-normal [font-family:inherit]">
            Add club dates to your own calendar
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Subscribe once in Google, Apple, or Outlook Calendar. Meetings and public events stay up to date on their own; your classes and due dates stay
            private here.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button asChild>
            <a href={feed.replace(/^https?:/, "webcal:")}>
              <CalendarPlus aria-hidden data-icon="inline-start" />
              Subscribe
            </a>
          </Button>
          <CopyButton value={feed} label="Copy link" toastMessage="Calendar link copied." size="default" />
        </div>
      </aside>
    </>
  );
}
