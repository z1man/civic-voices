import Link from "next/link";
import { ArrowUpRight, Ban, Globe } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { TabNav } from "@/components/shared/tab-nav";
import { Button } from "@/components/ui/button";
import { eventWhen, memberHref, phaseLabel, publicHref, staffHref, takenLabel } from "../../service";
import type { EventConsole } from "../../staff-queries";
import { AudiencePill, CheckInPill, PhasePill } from "../pills";

/** Title, state and tabs of one event. Stays in place while the organizer moves between its pages. */
export function StaffEventHeader({ data, now }: { data: EventConsole; now: Date }) {
  const { event, phase, registered, waiting } = data;
  const draft = phase === "draft";
  const cancelled = phase === "cancelled";
  return (
    <>
      <PageHeader
        size="compact"
        rule={false}
        className="mb-4 sm:mb-5"
        breadcrumb={[{ label: "Events", href: "/admin/events" }, { label: event.title }]}
        title={event.title}
        emoji={event.emoji}
        tone={event.tone}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
            <PhasePill phase={phase} label={phaseLabel(event, now)} />
            <AudiencePill audience={event.audience} />
            {data.checkIn.open && <CheckInPill />}
            <span>
              {eventWhen(event, "short")}
            </span>
            {!draft && (
              <span>
                {takenLabel(event.capacity, registered)}
                {waiting > 0 && `, ${waiting} waiting`}
              </span>
            )}
          </span>
        }
        actions={
          <>
            {event.audience === "public" && !draft && (
              <Button asChild variant="outline" size="sm">
                <Link href={publicHref(event.slug)}>
                  <Globe aria-hidden data-icon="inline-start" />
                  Public page
                </Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link href={memberHref(event.slug)}>
                {draft ? "Preview" : "Member view"}
                <ArrowUpRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          </>
        }
      />
      <TabNav
        label={`${event.title} sections`}
        className="mb-6 sm:mb-8"
        items={[
          { label: "Details", href: staffHref(event.id) },
          { label: "Sign-ups", href: staffHref(event.id, "sign-ups"), count: registered + waiting },
          { label: "Helpers", href: staffHref(event.id, "helpers"), count: data.helpers.taken },
          { label: "Check-in", href: staffHref(event.id, "check-in"), count: data.attended },
          { label: "Recap", href: staffHref(event.id, "recap") },
        ]}
      />
      {cancelled && (
        <div role="note" className="mb-6 flex items-start gap-3 rounded-xl bg-coral-soft px-4 py-3.5 text-sm ring-1 ring-coral/30">
          <Ban aria-hidden className="mt-0.5 size-4 shrink-0 text-coral-ink" />
          <p className="min-w-0 break-words">
            <span className="font-semibold">This event is cancelled.</span> {event.cancelReason}
            {data.canPublish && (
              <>
                {" "}
                <Link href={`${staffHref(event.id)}#manage`} className="font-medium text-primary underline underline-offset-4">
                  Restore it
                </Link>
              </>
            )}
          </p>
        </div>
      )}
    </>
  );
}
