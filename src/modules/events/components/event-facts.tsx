import { CalendarDays, DoorClosed, Globe, MapPin } from "lucide-react";
import { eventDay, eventHours, momentLabel, signUpsCloseAt, type EventTimes } from "../service";

export type EventFactsProps = {
  event: EventTimes & { registrationClosesAt: Date | null; location: string; hasRoom: boolean };
  /** Shown instead of the place when it isn't public. */
  hiddenPlace?: string;
  /** Leave out the closing time once it no longer matters. */
  showCloses: boolean;
};

/** Date, time, place and closing time of an event, as a labelled list. */
export function EventFacts({ event, hiddenPlace, showCloses }: EventFactsProps) {
  const place = event.location || hiddenPlace;
  return (
    <dl className="grid gap-4 text-[0.9375rem]">
      <div className="flex gap-3">
        <dt>
          <CalendarDays aria-hidden className="mt-0.5 size-5 text-muted-foreground" />
          <span className="sr-only">When</span>
        </dt>
        <dd>
          <time dateTime={event.startsAt.toISOString()} className="block font-semibold">
            {eventDay(event)}
          </time>
          <span className="text-sm text-muted-foreground">{eventHours(event)}, Pacific time</span>
        </dd>
      </div>
      {place && (
        <div className="flex gap-3">
          <dt>
            <MapPin aria-hidden className="mt-0.5 size-5 text-muted-foreground" />
            <span className="sr-only">Where</span>
          </dt>
          <dd className="min-w-0 font-semibold break-words">{place}</dd>
        </div>
      )}
      {event.hasRoom && (
        <div className="flex gap-3">
          <dt>
            <Globe aria-hidden className="mt-0.5 size-5 text-muted-foreground" />
            <span className="sr-only">Online</span>
          </dt>
          <dd className="font-semibold">{place ? "Also online" : "Online"}</dd>
        </div>
      )}
      {showCloses && event.registrationClosesAt && (
        <div className="flex gap-3">
          <dt>
            <DoorClosed aria-hidden className="mt-0.5 size-5 text-muted-foreground" />
            <span className="sr-only">Sign-ups close</span>
          </dt>
          <dd>
            <span className="block font-semibold">Sign up by {momentLabel(signUpsCloseAt(event))}</span>
          </dd>
        </div>
      )}
    </dl>
  );
}
