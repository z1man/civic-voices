import Link from "next/link";
import { ArrowRight, Clock3, DoorOpen, Hourglass, MapPin, Video } from "lucide-react";
import { DateTile } from "@/components/shared/date-tile";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDay, formatTimeRange } from "@/lib/dates";
import { clubDayKey, formatClub } from "@/lib/time";
import { tone as toneClasses, type Tone } from "@/lib/tones";
import { urlHost } from "@/lib/text";
import { cn } from "@/lib/utils";
import { Countdown } from "@/modules/meetings/components/countdown";
import type { SessionSummary } from "../queries";
import { roomOpensAt } from "../service";
import { DOT } from "./bits";
import { PhasePill } from "./pills";

const DAY_MS = 86_400_000;

/** Opens the online room in a new tab. Only rendered while the room is open (`session.roomUrl`). */
export function RoomButton({ url, className }: { url: string; className?: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ size: "lg" }), "h-12 gap-2 px-6 text-base font-semibold", className)}>
      <Video aria-hidden className="size-5!" />
      Join class
      <span className="sr-only"> (opens {urlHost(url)} in a new tab)</span>
    </a>
  );
}

/** Time and place in one line: "4:30–5:30 PM · Room 204 · Online". */
export function SessionFacts({ session, withDay = true, className }: { session: SessionSummary; withDay?: boolean; className?: string }) {
  const { startsAt, endsAt, place, roomHost } = session;
  return (
    <dl className={cn("flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground", className)}>
      <div className="flex items-center gap-1.5">
        <dt>
          <Clock3 aria-hidden className="size-4" />
          <span className="sr-only">Time</span>
        </dt>
        <dd>
          {withDay && `${formatDay(startsAt, "long")}${DOT}`}
          <span className="whitespace-nowrap">{formatTimeRange(startsAt, endsAt)}</span>
          <span className="sr-only"> Pacific time</span>
        </dd>
      </div>
      {place && (
        <div className="flex items-center gap-1.5">
          <dt>
            <MapPin aria-hidden className="size-4" />
            <span className="sr-only">Place</span>
          </dt>
          <dd>{place}</dd>
        </div>
      )}
      {roomHost && (
        <div className="flex items-center gap-1.5">
          <dt>
            <Video aria-hidden className="size-4" />
            <span className="sr-only">Online room</span>
          </dt>
          <dd>Online ({roomHost})</dd>
        </div>
      )}
    </dl>
  );
}

/** What to do about a session right now: join its room, know when the room opens, or go to the right place. */
function SessionAction({ session, now, href }: { session: SessionSummary; now: Date; href: string | null }) {
  const { phase, startsAt, place, roomHost, roomUrl } = session;
  const withinADay = phase === "upcoming" && startsAt.getTime() - now.getTime() < DAY_MS;
  const details = href && (
    <Button asChild variant="outline" size="lg" className="w-full">
      <Link href={href}>
        Session details
        <ArrowRight aria-hidden data-icon="inline-end" />
      </Link>
    </Button>
  );

  if (roomUrl) {
    return (
      <>
        <RoomButton url={roomUrl} className="w-full" />
        <p className="text-center text-xs text-muted-foreground">Opens {roomHost} in a new tab</p>
      </>
    );
  }
  if (phase === "live" || phase === "soon") {
    if (!place) return details;
    return (
      <p className="flex items-start gap-2.5 rounded-lg bg-leaf-soft px-4 py-3 text-sm">
        <DoorOpen aria-hidden className="mt-0.5 size-4.5 shrink-0 text-leaf-ink" />
        <span>
          In person: <strong className="font-semibold">{place}</strong>
        </span>
      </p>
    );
  }
  if (withinADay && roomHost) {
    const opens = roomOpensAt(session);
    return (
      <>
        <Button type="button" size="lg" disabled className="h-12 w-full gap-2 text-base font-semibold">
          <Video aria-hidden className="size-5!" />
          Join class
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          The room opens {clubDayKey(opens) !== clubDayKey(now) && "tomorrow "}at {formatClub(opens, "h:mm a")}
        </p>
      </>
    );
  }
  return details;
}

export type SessionHeroProps = {
  session: SessionSummary;
  now: Date;
  tone: Tone;
  /** Small label next to the status, e.g. the class or "Next session". */
  eyebrow?: string;
  /** Makes the title a link. Leave out on the session's own page, where the title is the page's heading (`level={1}`). */
  href?: string | null;
  level?: 1 | 2 | 3;
  /** Always puts the button below, for narrow columns. */
  stacked?: boolean;
};

/** The session that matters now: when and where it is, and the button to get in, on one screen even on a phone. */
export function SessionHero({ session, now, tone, eyebrow, href = null, level = 2, stacked = false }: SessionHeroProps) {
  const { phase, title, startsAt, endsAt } = session;
  const Heading = level === 1 ? "h1" : level === 2 ? "h2" : "h3";
  const open = phase === "live" || phase === "soon";
  const over = phase === "ended" || phase === "cancelled";
  const headingId = `session-${session.id}`;
  return (
    <section
      aria-labelledby={headingId}
      className={cn("relative overflow-hidden rounded-2xl bg-card shadow-sm", open ? "ring-2 ring-leaf/60" : "ring-1 ring-foreground/8")}
    >
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1.5", open ? "bg-leaf" : over ? "bg-muted-foreground/30" : toneClasses(tone).fill)} />
      <p role="status" className="sr-only">
        {phase === "soon" && session.roomUrl ? "The online room is open. You can join class now." : phase === "live" ? "This session is live now." : ""}
      </p>
      <div className={cn("flex flex-col gap-5 p-5 pl-6.5", !stacked && "sm:flex-row sm:items-center sm:gap-6 sm:p-6 sm:pl-8")}>
        <div className="flex min-w-0 flex-1 items-start gap-4 sm:gap-6">
          <DateTile date={startsAt} tone={tone} muted={over} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <PhasePill session={session} />
              {eyebrow && <span className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{eyebrow}</span>}
            </div>
            <Heading
              id={headingId}
              className={cn("font-display text-xl leading-tight font-semibold sm:text-2xl", phase === "cancelled" && "text-muted-foreground line-through")}
            >
              {href ? (
                <Link href={href} className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                  {title}
                </Link>
              ) : (
                title
              )}
            </Heading>
            <SessionFacts session={session} />
            {(open || (phase === "upcoming" && startsAt.getTime() - now.getTime() < DAY_MS)) && (
              <p className="flex items-center gap-1.5 text-sm font-medium">
                <Hourglass aria-hidden className="size-4 text-muted-foreground" />
                {phase === "live" ? "Ends in " : "Starts in "}
                <Countdown to={(phase === "live" ? endsAt : startsAt).toISOString()} serverNow={now.getTime()} />
              </p>
            )}
          </div>
        </div>
        <div className={cn("grid gap-2 empty:hidden", !stacked && "sm:w-60 sm:shrink-0")}>
          <SessionAction session={session} now={now} href={href} />
        </div>
      </div>
    </section>
  );
}
