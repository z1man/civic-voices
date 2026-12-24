import Link from "next/link";
import { ArrowRight, Clock3, MapPin } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { CLUB } from "@/config/club";
import { formatDay } from "@/lib/dates";
import { formatClub } from "@/lib/time";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { EVENT_KIND_META } from "../constants";
import type { PublicEventSummary } from "../public";
import { eventWhen, publicHref } from "../service";
import { KindPill, PhasePill } from "./pills";

export const HIDDEN_PLACE = "Location shared with members";

/** What the public learns about the place: the address staff made public, "Online", or that members know. */
export function publicPlace(event: Pick<PublicEventSummary, "location" | "format">): string {
  if (event.format === "online") return "Online";
  const place = event.location ?? HIDDEN_PLACE;
  return event.format === "hybrid" ? `${place}, and online` : place;
}

/** "7 spots left" · "Full, waitlist open" · "Sign-ups are closed" (null when there's nothing to say). */
export function publicAvailability(event: Pick<PublicEventSummary, "signUps" | "spotsLeft" | "status">): string | null {
  if (event.status === "cancelled") return null;
  if (event.signUps === "closed") return "Sign-ups are closed";
  if (event.signUps === "waitlist") return "Full, waitlist open";
  if (event.signUps === "full") return "Full";
  return event.spotsLeft === null ? "Sign-ups are open" : `${event.spotsLeft} ${event.spotsLeft === 1 ? "spot" : "spots"} left`;
}

/** A public event on /events: a colored cover with its date, then what, when, where and how full it is. */
export function PublicEventCard({ event, level: Heading = "h3" }: { event: PublicEventSummary; level?: "h2" | "h3" }) {
  const t = toneClasses(event.tone);
  const cancelled = event.status === "cancelled";
  const spots = publicAvailability(event);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8 transition-[box-shadow,transform] duration-200 focus-within:ring-ring hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transform-none">
      <div aria-hidden className={cn("relative grid h-36 place-items-center overflow-hidden", t.softBg, cancelled && "opacity-60 grayscale")}>
        <span className="pattern-dots pattern-fade absolute inset-0 opacity-70" />
        <Emoji name={event.emoji} size={72} decorative className="-rotate-6 transition-transform duration-300 group-hover:rotate-0 group-hover:scale-105" />
        <span className="absolute top-3 left-3 grid w-14 overflow-hidden rounded-xl bg-card text-center shadow-sm ring-1 ring-foreground/10">
          <span className={cn("py-0.5 text-[0.625rem] font-bold tracking-[0.16em] uppercase", t.strong)}>{formatClub(event.startsAt, "MMM")}</span>
          <span className="py-1 font-display text-2xl leading-none font-semibold tabular-nums">{formatClub(event.startsAt, "d")}</span>
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          {cancelled ? <PhasePill phase="cancelled" label="Cancelled" /> : <KindPill kind={event.kind} tone={event.tone} />}
          {spots && <span className="text-xs font-medium text-muted-foreground">{spots}</span>}
        </div>
        <Heading className="mt-3 font-display text-xl leading-snug font-semibold tracking-tight text-balance break-words">
          <Link
            href={publicHref(event.slug)}
            className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {event.title}
          </Link>
        </Heading>
        {event.summary && <p className="mt-2 text-[0.9375rem] text-pretty break-words text-muted-foreground">{event.summary}</p>}
        <dl className="mt-auto grid gap-1.5 pt-5 text-sm">
          <div className="flex items-start gap-2">
            <dt>
              <Clock3 aria-hidden className="mt-0.5 size-4 text-muted-foreground" />
              <span className="sr-only">When</span>
            </dt>
            <dd>
              {eventWhen(event)}
            </dd>
          </div>
          <div className="flex items-start gap-2">
            <dt>
              <MapPin aria-hidden className="mt-0.5 size-4 text-muted-foreground" />
              <span className="sr-only">Where</span>
            </dt>
            <dd className="min-w-0 break-words">{publicPlace(event)}</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

/** The club's weekly meetings, next to the one-off events. */
export function WeeklyMeetingsCard({ level: Heading = "h3" }: { level?: "h2" | "h3" }) {
  const { schedule } = CLUB;
  return (
    <article className="group relative flex h-full flex-col justify-between gap-8 overflow-hidden rounded-2xl bg-midnight p-6 text-paper shadow-sm ring-1 ring-white/10 transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transform-none">
      <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-60 [--pattern-color:rgb(255_255_255/0.14)]" />
      <div className="relative">
        <Emoji name="raising-hands" size={48} decorative />
        <p className="mt-4 text-xs font-semibold tracking-[0.16em] text-sun uppercase">Every week</p>
        <Heading className="mt-1.5 font-display text-xl leading-snug font-semibold tracking-tight">
          <Link href="/schedule" className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-sun/60">
            {schedule.weekdayLabel.replace(/s$/, "")} club meetings
          </Link>
        </Heading>
        <p className="mt-2 text-[0.9375rem] text-paper/75">
          {schedule.timeLabel} at {schedule.location}. Writing, speaking, and discussion for {CLUB.grades.label.toLowerCase()}.
        </p>
      </div>
      <p className="relative inline-flex items-center gap-1.5 text-sm font-semibold text-sun">
        See every date
        <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transform-none" />
      </p>
    </article>
  );
}

/** Past public events: a quiet list, so visitors get a feel for what the club does. */
export function PastPublicEvents({ events }: { events: PublicEventSummary[] }) {
  return (
    <ul className="divide-y divide-border/70 border-y border-border/70">
      {events.map((event) => (
        <li key={event.slug} className="relative flex items-center gap-4 py-4 hover:bg-muted/40 sm:gap-6 sm:px-3">
          <Emoji name={event.emoji} size={36} decorative />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg leading-snug font-semibold break-words">
              <Link
                href={publicHref(event.slug)}
                className="underline-offset-4 outline-none after:absolute after:inset-0 hover:underline focus-visible:after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
              >
                {event.title}
              </Link>
            </h3>
            <p className="text-sm text-muted-foreground">
              {EVENT_KIND_META[event.kind].label} · {formatDay(event.startsAt, "full")}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
