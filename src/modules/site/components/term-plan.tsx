import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { formatMeetingDate, termName, termUnits, type MeetingSchedule, type PlannedUnit } from "../schedule";
import { Reveal } from "./reveal";
import { SiteHeading } from "./site-heading";

const CARD = "relative h-full overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8";

function UnitHeading({ unit, number, level }: { unit: PlannedUnit; number: number; level: 3 | 4 }) {
  const Heading = level === 3 ? "h3" : "h4";
  const t = tone(unit.tone);
  return (
    <div className="flex items-start gap-4">
      <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", t.softBg)}>
        <Emoji name={unit.emoji} size={36} decorative />
      </span>
      <div className="min-w-0">
        <p className={cn("text-xs font-semibold tracking-[0.12em] uppercase", t.text)}>
          Unit {number} · <span className="whitespace-nowrap">{unit.dates}</span>
        </p>
        <Heading className="mt-1 font-display text-xl leading-snug font-semibold tracking-tight text-balance">{unit.title}</Heading>
      </div>
    </div>
  );
}

/** The five units of the term as compact cards, for the home page. The schedule page has every meeting. */
export function TermPlanOverview({ schedule }: { schedule: MeetingSchedule }) {
  const units = termUnits(schedule);
  if (units.length === 0) return null;
  return (
    <section aria-labelledby="plan-title" id="plan">
      <Container className="py-20 sm:py-28">
        <SiteHeading
          id="plan-title"
          eyebrow={termName()}
          tone="grape"
          title="What we do this term"
          description="Games first, then debates, city budgets, and a project that helps someone. One hour a week, no experience needed."
          actions={
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/schedule#plan">
                Every meeting
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          }
        />
        <ol className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-6">
          {units.map((unit, i) => (
            <li key={unit.id} className={i < 3 ? "lg:col-span-2" : "lg:col-span-3"}>
              <Reveal delay={(i % 3) * 70} className="h-full">
                <article className={cn(CARD, "p-6")}>
                  <UnitHeading unit={unit} number={i + 1} level={3} />
                  <p className="mt-4 text-[0.9375rem] text-pretty text-muted-foreground">{unit.goal}</p>
                </article>
              </Reveal>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

/** Every unit with its meetings: date, title, and what happens. Follows the meetings as staff changed them. */
export function TermPlan({ schedule }: { schedule: MeetingSchedule }) {
  const units = termUnits(schedule);
  if (units.length === 0) return null;
  const guests = units.some((unit) => unit.sessions.some((session) => session.guest));
  return (
    <section aria-labelledby="plan-title" id="plan" className="mt-20 scroll-mt-24 sm:mt-24">
      <SiteHeading
        id="plan-title"
        eyebrow="The plan"
        tone="grape"
        title="What happens at each meeting"
        description={`${units.length} units, one hour a week. Members find the full agenda in the members hub.`}
      />
      <ol className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {units.map((unit, i) => {
          // The last of an odd number of units gets the whole row.
          const wide = units.length % 2 === 1 && i === units.length - 1;
          return (
            <li key={unit.id} className={cn(wide && "lg:col-span-2")}>
              <article className={cn(CARD, "p-5 sm:p-7")}>
                <UnitHeading unit={unit} number={i + 1} level={3} />
                <p className="mt-4 text-[0.9375rem] text-pretty text-muted-foreground">{unit.goal}</p>
                <ol
                  className={cn(
                    "mt-5 divide-y divide-border/70 border-t border-border/70",
                    wide && "lg:grid lg:grid-cols-2 lg:gap-x-10 lg:divide-y-0",
                  )}
                >
                  {unit.sessions.map(({ meeting, title, summary, guest }) => (
                    <li key={meeting.date} className="grid grid-cols-1 gap-x-5 gap-y-1 py-4 last:pb-0 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
                      <p className={cn("text-sm font-semibold tabular-nums", tone(unit.tone).text)}>
                        <time dateTime={meeting.start.toISOString()}>{formatMeetingDate(meeting)}</time>
                      </p>
                      <div className="min-w-0">
                        <h4 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem] font-semibold">
                          <span className={cn("break-words", meeting.cancelled && "text-muted-foreground line-through")}>{title}</span>
                          {meeting.cancelled ? (
                            <span className="rounded-full bg-coral-soft px-2 py-0.5 text-xs font-semibold text-coral-ink">Cancelled</span>
                          ) : (
                            guest && <span className="rounded-full bg-sun-soft px-2 py-0.5 text-xs font-semibold text-sun-ink">Guest planned</span>
                          )}
                        </h4>
                        {summary && !meeting.cancelled && <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{summary}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </article>
            </li>
          );
        })}
      </ol>
      <p className="mt-6 max-w-3xl text-sm text-pretty text-muted-foreground">
        The plan can change with what members enjoy.
        {guests &&
          " “Guest planned” means that we would like to welcome someone from outside the club. We name guests once they have said yes, and there is always a plan B."}
      </p>
    </section>
  );
}
