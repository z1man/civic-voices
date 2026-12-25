import { clubDateTime, formatClub } from "@/lib/time";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import type { WeekActivity } from "../types";

const dayOf = (week: WeekActivity) => clubDateTime(week.start, "12:00");

/**
 * Lessons finished per week as bars. Each bar carries its number, and a table with the same data is there for
 * screen readers.
 */
export function ActivityChart({ weeks }: { weeks: WeekActivity[] }) {
  const total = weeks.reduce((sum, week) => sum + week.lessons, 0);
  const max = Math.max(1, ...weeks.map((week) => week.lessons));
  const current = weeks.at(-1);
  return (
    <figure className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-semibold">
          {total ? `${plural(total, "lesson")} in the last ${weeks.length} weeks` : `No lessons in the last ${weeks.length} weeks`}
        </span>
        <span className="text-sm text-muted-foreground">{current?.lessons ? `${current.lessons} this week` : "None yet this week"}</span>
      </figcaption>

      <div aria-hidden className="mt-6 flex h-40 items-end gap-1 border-b border-border min-[22.5rem]:gap-1.5 sm:gap-3">
        {weeks.map((week) => (
          <div key={week.start} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <span className={cn("mb-1.5 text-sm font-semibold tabular-nums", !week.lessons && "font-normal text-muted-foreground")}>{week.lessons}</span>
            <div
              className={cn("w-full max-w-14 rounded-t-md", week.lessons ? (week === current ? "bg-primary" : "bg-primary/45") : "bg-muted")}
              style={{ height: week.lessons ? `${(week.lessons / max) * 78}%` : "3px" }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex gap-1 text-center text-[0.625rem] leading-tight text-muted-foreground min-[22.5rem]:gap-1.5 min-[22.5rem]:text-[0.6875rem] sm:gap-3 sm:text-xs">
        {weeks.map((week) => (
          <span key={week.start} className={cn("min-w-0 flex-1", week === current && "font-semibold text-foreground")}>
            {week === current ? "This week" : (
              <>
                <span className="sm:hidden">{formatClub(dayOf(week), "M/d")}</span>
                <span className="max-sm:hidden">{formatClub(dayOf(week), "MMM d")}</span>
              </>
            )}
          </span>
        ))}
      </div>

      <div className="sr-only">
        <table>
          <caption>Lessons finished per week</caption>
          <thead><tr><th scope="col">Week starting</th><th scope="col">Lessons</th><th scope="col">Minutes</th></tr></thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.start}>
                <th scope="row">{formatClub(dayOf(week), "MMMM d, yyyy")}{week === current && " (this week)"}</th>
                <td>{week.lessons}</td>
                <td>{week.minutes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
