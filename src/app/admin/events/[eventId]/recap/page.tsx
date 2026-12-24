import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { StaffCard } from "@/modules/events/components/staff/form";
import { RecapForm } from "@/modules/events/components/staff/recap-form";
import { eventDay, hasStarted, memberHref, staffHref } from "@/modules/events/service";
import { organizerPage } from "@/modules/events/staff-page";

export async function generateMetadata({ params }: PageProps<"/admin/events/[eventId]/recap">): Promise<Metadata> {
  const { event } = await organizerPage((await params).eventId);
  return { title: `Recap: ${event.title}` };
}

/** What happened, for members who were there and members who missed it. */
export default async function RecapPage({ params }: PageProps<"/admin/events/[eventId]/recap">) {
  const { event, phase, attended } = await organizerPage((await params).eventId);
  if (event.status !== "published" || !hasStarted(event)) {
    return (
      <EmptyState
        emoji="newspaper"
        tone="sun"
        title={phase === "cancelled" ? "No recap for a cancelled event" : "The recap comes after the event"}
        description={
          phase === "cancelled"
            ? "If the event happens after all, restore it first."
            : `From ${eventDay(event)} on, you can write a few lines here about what happened. Members read them on the event page.`
        }
        action={
          <Button asChild variant="outline">
            <Link href={staffHref(event.id)}>Back to the details</Link>
          </Button>
        }
      />
    );
  }

  return (
    <RecapForm key={event.id} eventId={event.id} version={event.version} recap={event.recap}>
      <StaffCard title="A good recap">
        <ul className="grid list-disc gap-2 pl-4 text-sm text-muted-foreground marker:text-foreground/40">
          <li>Say what people did and what they took away from it.</li>
          <li>Thank the helpers.</li>
          <li>Say what comes next, if you know.</li>
        </ul>
        <p className="flex items-start gap-2 border-t border-border/70 pt-4 text-sm text-muted-foreground">
          <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
          For members only, also when the event is public.
        </p>
        {event.recap && (
          <Button asChild variant="outline" className="w-full justify-start">
            <Link href={`${memberHref(event.slug)}#recap`}>See it on the event page</Link>
          </Button>
        )}
      </StaffCard>
      {attended === 0 && (
        <StaffCard title="Attendance">
          <p className="text-sm text-muted-foreground">Nobody is marked present yet. Attending earns XP, so take attendance while you remember who was there.</p>
          <Button asChild variant="outline" className="w-full justify-start">
            <Link href={staffHref(event.id, "check-in")}>Take attendance</Link>
          </Button>
        </StaffCard>
      )}
    </RecapForm>
  );
}
