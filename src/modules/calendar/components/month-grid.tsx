import Link from "next/link";
import { CALENDAR_KIND_META, type CalendarItem } from "@/lib/calendar/types";
import { clubDateTime, formatClub } from "@/lib/time";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { isPast, itemsByDay, itemTime, monthGrid } from "../service";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MAX_PER_DAY = 3;

function DayItem({ item, day, now }: { item: CalendarItem; day: string; now: Date }) {
  const meta = CALENDAR_KIND_META[item.kind];
  const t = tone(meta.tone);
  const cancelled = item.status === "cancelled";
  const muted = cancelled || item.status === "done" || isPast(item, now);
  return (
    <li>
      <Link
        href={item.href}
        className={cn(
          "flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs leading-tight font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          muted ? "bg-muted text-muted-foreground hover:bg-muted/70" : cn(t.soft, "hover:brightness-[0.97] dark:hover:brightness-110"),
          cancelled && "line-through",
        )}
      >
        <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", muted ? "bg-muted-foreground/50" : t.fill)} />
        <span className="truncate">{item.title}</span>
        <span className="sr-only">
          , {meta.label}, {itemTime(item, day)}
          {cancelled ? ", cancelled" : ""}
          {item.badge ? `, ${item.badge}` : ""}
        </span>
      </Link>
    </li>
  );
}

/** A month as a real table (weeks × weekdays). Up to three items per day; the rest are one click away in the list. */
export function MonthGrid({
  month,
  label,
  items,
  today,
  now,
  dayHref,
}: {
  month: string;
  label: string;
  items: readonly CalendarItem[];
  today: string;
  now: Date;
  /** Link to one day in the list view. */
  dayHref: (day: string) => string;
}) {
  const days = itemsByDay(items);
  return (
    <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr className="border-b border-border/80">
            {WEEKDAYS.map((weekday) => (
              <th key={weekday} scope="col" className="px-2 py-2.5 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <abbr title={weekday} className="no-underline">
                  {weekday.slice(0, 3)}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week) => (
            <tr key={week[0].day} className="border-b border-border/60 last:border-b-0">
              {week.map(({ day, inMonth }) => {
                const dayItems = days.get(day) ?? [];
                const isToday = day === today;
                const hidden = dayItems.length - MAX_PER_DAY;
                return (
                  <td key={day} className={cn("h-28 border-r border-border/60 p-1.5 align-top last:border-r-0 lg:h-32", !inMonth && "bg-muted/40")}>
                    <p className="mb-1 flex px-0.5">
                      <time
                        dateTime={day}
                        aria-current={isToday ? "date" : undefined}
                        className={cn(
                          "grid size-6 place-items-center rounded-full text-xs font-semibold tabular-nums",
                          isToday ? "bg-primary text-primary-foreground" : inMonth ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        <span aria-hidden>{Number(day.slice(8))}</span>
                        <span className="sr-only">
                          {formatClub(clubDateTime(day, "12:00"), "MMMM d")}
                          {isToday ? " (today)" : ""}
                        </span>
                      </time>
                    </p>
                    {dayItems.length > 0 && (
                      <ul className="space-y-1">
                        {dayItems.slice(0, hidden > 0 ? MAX_PER_DAY - 1 : MAX_PER_DAY).map((item) => (
                          <DayItem key={item.key} item={item} day={day} now={now} />
                        ))}
                        {hidden > 0 && (
                          <li>
                            <Link
                              href={dayHref(day)}
                              className="block rounded-md px-1.5 py-0.5 text-xs font-semibold text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                            >
                              {hidden + 1} more
                              <span className="sr-only"> on {formatClub(clubDateTime(day, "12:00"), "MMMM d")}</span>
                            </Link>
                          </li>
                        )}
                      </ul>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
