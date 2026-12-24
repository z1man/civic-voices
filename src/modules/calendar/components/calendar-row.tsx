import Link from "next/link";
import { Clock, MapPin } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { CALENDAR_KIND_META, type CalendarItem } from "@/lib/calendar/types";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { isPast, itemTime } from "../service";

const BADGE_TONES: Record<string, string> = {
  Missing: "bg-coral-soft text-coral-ink",
  "Turned in": "bg-leaf-soft text-leaf-ink",
  "Turned in late": "bg-sun-soft text-sun-ink",
  Returned: "bg-grape-soft text-grape-ink",
  Going: "bg-leaf-soft text-leaf-ink",
  Attended: "bg-leaf-soft text-leaf-ink",
  "Signed up": "bg-leaf-soft text-leaf-ink",
};

/** One thing on the calendar as a full-width row: kind, title, time, place, and the viewer's own state. */
export function CalendarRow({ item, day, now, compact = false }: { item: CalendarItem; /** The club day this row is listed under. */ day: string; now: Date; compact?: boolean }) {
  const meta = CALENDAR_KIND_META[item.kind];
  const t = tone(meta.tone);
  const cancelled = item.status === "cancelled";
  const past = isPast(item, now) || item.status === "done";
  return (
    <li className={cn("group relative flex items-center gap-3.5 px-4 transition-colors hover:bg-muted/50 sm:px-5", compact ? "py-3" : "py-3.5")}>
      <span aria-hidden className={cn("absolute inset-y-2.5 left-0 w-[3px] rounded-r-full", cancelled ? "bg-muted-foreground/40" : t.fill)} />
      <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-lg", cancelled || past ? "bg-muted" : t.softBg)}>
        <Emoji name={meta.emoji} size={22} decorative className={cancelled ? "opacity-50 grayscale" : undefined} />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-[0.9375rem] leading-snug font-semibold", (cancelled || past) && "text-muted-foreground")}>
          <Link
            href={item.href}
            className={cn(
              "outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset",
              cancelled && "line-through",
            )}
          >
            {item.title}
          </Link>
          <span className="sr-only">
            , {meta.label}
            {cancelled ? ", cancelled" : ""}
          </span>
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock aria-hidden className="size-3.5" />
            {itemTime(item, day)}
          </span>
          {item.detail && (
            <span className="inline-flex min-w-0 items-center gap-1">
              {item.kind !== "deadline" && <MapPin aria-hidden className="size-3.5 shrink-0" />}
              <span className="truncate">{item.detail}</span>
            </span>
          )}
        </p>
      </div>
      {cancelled ? (
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">Cancelled</span>
      ) : (
        item.badge && (
          <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", BADGE_TONES[item.badge] ?? "bg-muted text-muted-foreground")}>
            {item.badge}
          </span>
        )
      )}
    </li>
  );
}
