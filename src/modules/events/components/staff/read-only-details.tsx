import { Lock } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { plural } from "@/lib/text";
import type { EventConsole } from "../../staff-queries";
import { EventFacts } from "../event-facts";
import { StaffCard } from "./form";

/** For student leaders once a public event is live: everything about it, without the editor. */
export function ReadOnlyDetails({ event, children }: { event: EventConsole["event"]; children: React.ReactNode }) {
  return (
    <>
      <div role="note" className="mb-6 flex items-start gap-3 rounded-xl bg-sky-soft px-4 py-3.5 text-sm ring-1 ring-sky/40">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-sky-ink" />
        <p>
          <span className="font-semibold">This event is on the public website, so the advisor changes its details.</span> You can run its sign-ups, helpers, check-in, and recap.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <div className="grid min-w-0 gap-5">
          <StaffCard title="Date, place, and sign-ups">
            <EventFacts event={{ ...event, hasRoom: !!event.onlineUrl }} showCloses />
            <dl className="grid gap-x-6 gap-y-3 border-t border-border/70 pt-5 text-sm sm:grid-cols-2">
              <Fact label="Spots">{event.capacity === null ? "No limit" : `${plural(event.capacity, "spot")}${event.waitlist ? ", with a waitlist" : ", no waitlist"}`}</Fact>
              <Fact label="Place on the public page">{event.locationPublic ? "Shown" : "“Location shared with members”"}</Fact>
              {event.onlineUrl && (
                <Fact label="Online room">
                  <a href={event.onlineUrl} target="_blank" rel="noopener noreferrer" className="font-medium break-all text-primary underline-offset-4 hover:underline">
                    {event.onlineUrl}
                  </a>
                </Fact>
              )}
            </dl>
          </StaffCard>
          <StaffCard title="What to expect" description={event.summary}>
            {event.description ? <Markdown source={event.description} /> : <p className="text-sm text-muted-foreground">No description yet.</p>}
          </StaffCard>
          {event.familyNote && (
            <StaffCard title="Note for families">
              <p className="text-[0.9375rem] break-words whitespace-pre-line text-muted-foreground">{event.familyNote}</p>
            </StaffCard>
          )}
        </div>
        <aside aria-label="Manage the event" className="grid min-w-0 gap-5">
          {children}
        </aside>
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}
