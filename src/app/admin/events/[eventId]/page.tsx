import type { Metadata } from "next";
import Link from "next/link";
import { Copy } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { clubDayKey } from "@/lib/time";
import { CancelEvent, DeleteDraft, DuplicateEvent, RestoreEvent } from "@/modules/events/components/staff/event-actions";
import { EventForm } from "@/modules/events/components/staff/event-form";
import { StaffCard } from "@/modules/events/components/staff/form";
import { ReadOnlyDetails } from "@/modules/events/components/staff/read-only-details";
import { OFF_BOARD_STATUSES } from "@/modules/events/constants";
import { eventDay, hasEnded, staffIdeasHref } from "@/modules/events/service";
import { organizerPage } from "@/modules/events/staff-page";
import { eventFormValues } from "@/modules/events/validation";

export async function generateMetadata({ params }: PageProps<"/admin/events/[eventId]">): Promise<Metadata> {
  const { event } = await organizerPage((await params).eventId);
  return { title: event.title };
}

/** Details: what the event is, and what can happen to it (publish, duplicate, cancel, restore, delete). */
export default async function EventDetailsPage({ params, searchParams }: PageProps<"/admin/events/[eventId]">) {
  const [data, query] = await Promise.all([organizerPage((await params).eventId), searchParams]);
  const { event, phase, registered, waiting, attended, idea } = data;
  const now = new Date();
  const over = hasEnded(event, now);
  const people = registered + waiting;

  const manage = (
    <>
      <StaffCard title="Manage" className="scroll-mt-24">
        <div id="manage" className="grid scroll-mt-24 gap-3">
          {phase === "cancelled" &&
            (data.canPublish ? (
              <RestoreEvent eventId={event.id} version={event.version} title={event.title} people={people} over={over} />
            ) : (
              <p className="text-sm text-muted-foreground">Only the advisor can put a public event back on the website.</p>
            ))}
          <DuplicateEvent eventId={event.id} />
          {event.status === "published" &&
            (attended > 0 ? (
              <p className="text-xs text-muted-foreground">People have checked in, so this event can&apos;t be cancelled.</p>
            ) : (
              <CancelEvent eventId={event.id} title={event.title} people={over ? 0 : people} />
            ))}
          {phase === "draft" && <DeleteDraft eventId={event.id} title={event.title} fromIdea={idea !== null} />}
        </div>
      </StaffCard>
      <div className="grid gap-1 px-1 text-xs text-muted-foreground">
        {idea && (
          <p>
            From a member&apos;s idea:{" "}
            <Link href={staffIdeasHref(OFF_BOARD_STATUSES.includes(idea.status) ? "hidden" : "planned")} className="font-medium text-primary underline-offset-4 hover:underline">
              {idea.title}
            </Link>
          </p>
        )}
        <p>
          Added <RelativeTime date={event.createdAt} />
          {data.createdBy && ` by ${data.createdBy}`}
        </p>
        {data.editedBy && (
          <p>
            Last change <RelativeTime date={event.updatedAt} /> by {data.editedBy}
          </p>
        )}
      </div>
    </>
  );

  if (!data.canEditDetails) return <ReadOnlyDetails event={event}>{manage}</ReadOnlyDetails>;
  return (
    <>
      {query.copied === "1" && phase === "draft" && (
        <div role="note" className="mb-6 flex items-start gap-3 rounded-xl bg-sun-soft px-4 py-3.5 text-sm ring-1 ring-sun/40">
          <Copy aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
          <p>
            <span className="font-semibold">This is your copy.</span> It has the same details and helper roles, on {eventDay(event)}. Check the date before you publish.
          </p>
        </div>
      )}
      <EventForm
        key={event.id}
        initial={eventFormValues(event)}
        event={{ id: event.id, version: event.version, status: event.status, over, registered, helperRoles: data.helpers.roles }}
        canPublishPublicly={data.canPublishPublicly}
        today={clubDayKey(now)}
      >
        {manage}
      </EventForm>
    </>
  );
}
