import type { Metadata } from "next";
import Link from "next/link";
import { Check, Download } from "lucide-react";
import { DataList } from "@/components/shared/data-list";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { HelpingPill } from "@/modules/events/components/pills";
import { SendReminder } from "@/modules/events/components/staff/event-actions";
import { StaffCard } from "@/modules/events/components/staff/form";
import { GiveSpot, RemoveSignUp } from "@/modules/events/components/staff/sign-up-actions";
import { hasEnded, hasStarted, momentLabel, signUpsCloseAt, staffHref, takenLabel } from "@/modules/events/service";
import { organizerPage } from "@/modules/events/staff-page";
import { getSignUpSheet, type SheetEntry } from "@/modules/events/staff-queries";

export async function generateMetadata({ params }: PageProps<"/admin/events/[eventId]/sign-ups">): Promise<Metadata> {
  const { event } = await organizerPage((await params).eventId);
  return { title: `Sign-ups: ${event.title}` };
}

/** Who has a spot, who is waiting and who cancelled. Only organizers see names. */
export default async function SignUpsPage({ params }: PageProps<"/admin/events/[eventId]/sign-ups">) {
  const { viewer, event, phase, registered, waiting } = await organizerPage((await params).eventId);
  if (phase === "draft") {
    return (
      <EmptyState
        emoji="calendar"
        tone="sun"
        title="Sign-ups open when you publish"
        description="Then everyone with a spot, and everyone waiting for one, is listed here."
        action={
          <Button asChild variant="outline">
            <Link href={staffHref(event.id)}>Back to the details</Link>
          </Button>
        }
      />
    );
  }

  const now = new Date();
  const sheet = await getSignUpSheet(viewer, event.id);
  const withSpot = sheet.filter((entry) => entry.status === "registered");
  const line = sheet.filter((entry) => entry.status === "waitlisted");
  const cancelled = sheet.filter((entry) => entry.status === "cancelled");
  const over = hasEnded(event, now);
  const running = event.status === "published" && !hasStarted(event, now);
  const full = event.capacity !== null && registered >= event.capacity;
  const recipients = withSpot.filter((entry) => entry.userId !== viewer.id && entry.active).length;
  const closed = now >= signUpsCloseAt(event);

  const remove = (entry: SheetEntry) =>
    !over &&
    entry.registrationId && (
      <RemoveSignUp
        eventId={event.id}
        registrationId={entry.registrationId}
        name={entry.displayName}
        hasSpot={entry.status === "registered"}
        waiting={waiting}
        helping={entry.helperRoles.length > 0}
      />
    );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="min-w-0 space-y-10">
        <Section
          id="spots"
          title="Have a spot"
          description={`${takenLabel(event.capacity, registered)}.`}
        >
          {withSpot.length > 0 ? (
            <DataList aria-label="People with a spot">
              {withSpot.map((entry) => (
                <Person key={entry.userId} entry={entry} when="Signed up">
                  {remove(entry)}
                </Person>
              ))}
            </DataList>
          ) : (
            <EmptyState
              size="sm"
              level={3}
              title="Nobody has signed up yet"
              description={running && !closed ? "Share the event page, or mention it at the next meeting." : "Sign-ups are closed."}
            />
          )}
        </Section>

        {(line.length > 0 || (event.waitlist && event.capacity !== null && running)) && (
          <Section id="waitlist" title="Waitlist" description="In order. When a spot opens up, the first person gets it and a notification.">
            {line.length > 0 ? (
              <DataList aria-label="Waitlist">
                {line.map((entry) => (
                  <Person key={entry.userId} entry={entry} when="Joined">
                    {running && entry.active && entry.registrationId && (
                      <GiveSpot eventId={event.id} registrationId={entry.registrationId} name={entry.displayName} capacity={event.capacity} full={full} />
                    )}
                    {remove(entry)}
                  </Person>
                ))}
              </DataList>
            ) : (
              <p className="text-sm text-muted-foreground">Nobody is waiting.</p>
            )}
          </Section>
        )}

        {cancelled.length > 0 && (
          <Section id="cancelled" title="Not coming anymore" description="They cancelled, an organizer took them off, or their account can't take part. They can sign up again while sign-ups are open.">
            <DataList aria-label="People who aren't coming anymore">
              {cancelled.map((entry) => (
                <Person key={entry.userId} entry={entry} when="Signed up" />
              ))}
            </DataList>
          </Section>
        )}
      </div>

      <aside aria-label="Reminder and export" className="grid min-w-0 gap-5">
        <StaffCard title="Reminder">
          {event.reminderSentAt ? (
            <p className="flex items-start gap-2 text-sm text-leaf-ink">
              <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
              Sent on {momentLabel(event.reminderSentAt)}. One per event keeps notifications calm.
            </p>
          ) : event.status === "cancelled" ? (
            <p className="text-sm text-muted-foreground">This event is cancelled.</p>
          ) : over ? (
            <p className="text-sm text-muted-foreground">This event is over.</p>
          ) : recipients === 0 ? (
            <p className="text-sm text-muted-foreground">Once people have signed up, you can send them one reminder with the time and place.</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">Send everyone with a spot one notification with the time and place. A day or two before works well.</p>
              <SendReminder eventId={event.id} recipients={recipients} />
            </>
          )}
        </StaffCard>
        <StaffCard title="Export">
          <p className="text-sm text-muted-foreground">Names, usernames, sign-ups, helper roles, and attendance. No email addresses. Each download is logged.</p>
          <Button asChild variant="outline" className="w-full justify-start">
            <a href={staffHref(event.id, "sign-ups.csv")} download>
              <Download aria-hidden data-icon="inline-start" />
              Download CSV
            </a>
          </Button>
        </StaffCard>
      </aside>
    </div>
  );
}

function Person({ entry, when, children }: { entry: SheetEntry; when: string; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
      {entry.position !== null && (
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sun-soft text-sm font-semibold text-sun-ink tabular-nums">
          <span className="sr-only">Number </span>
          {entry.position}
        </span>
      )}
      <div className="min-w-0 flex-1 basis-52">
        <UserChip user={entry} showRole />
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground">
          {entry.joinedAt && (
            <span>
              {when} {momentLabel(entry.joinedAt)}
            </span>
          )}
          {!entry.active && <span>· Account paused</span>}
          {entry.attendance && (
            <span className="inline-flex items-center gap-1 font-medium text-leaf-ink">
              <Check aria-hidden className="size-3.5" />
              Was there
            </span>
          )}
          <HelpingPill roles={entry.helperRoles} />
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-1 empty:hidden">{children}</div>}
    </li>
  );
}
