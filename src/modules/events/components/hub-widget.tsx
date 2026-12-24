import "server-only";
import Link from "next/link";
import { DateTile } from "@/components/shared/date-tile";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import type { HubWidgetProps } from "@/modules/hub/widgets";
import { getComingUp } from "../queries";
import { eventPhase, memberHref, phaseLabel, placeLabel } from "../service";
import { availability } from "./event-lists";
import { CheckInPill, HelpingPill, MySignUpPill, PhasePill } from "./pills";

/** Hub: up to three upcoming events, the member's own first. Nothing at all when none are planned. */
export async function EventsHubWidget({ user, now }: HubWidgetProps) {
  const events = await getComingUp(user, now);
  if (events.length === 0) return null;
  return (
    <HubSection id="events-coming-up" title="Coming up" href="/hub/events" linkLabel="All events">
      <HubCard className="p-0">
        <ul className="divide-y divide-border/70">
          {events.map((event) => {
            const phase = eventPhase(event, now);
            const spots = availability(event, now);
            return (
              <li key={event.id} className="relative flex items-start gap-4 px-5 py-4 transition-colors focus-within:bg-muted/50 hover:bg-muted/50">
                <DateTile date={event.startsAt} size="sm" tone={event.tone} />
                <div className="min-w-0 flex-1">
                  <h3 className="leading-snug font-semibold break-words">
                    <Link
                      href={memberHref(event.slug)}
                      className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                    >
                      {event.title}
                    </Link>
                  </h3>
                  <p className="mt-0.5 text-sm break-words text-muted-foreground">
                    {phaseLabel(event, now)} · {placeLabel(event)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {phase === "live" && <PhasePill phase="live" label="Happening now" />}
                    {event.checkInOpen && !event.attended && <CheckInPill />}
                    {event.mine ? <MySignUpPill mine={event.mine} /> : spots}
                    <HelpingPill roles={event.helping} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </HubCard>
    </HubSection>
  );
}
