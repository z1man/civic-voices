import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { typedOrigin } from "@/lib/site-address";
import { clubDayKey } from "@/lib/time";
import { qrMatrix } from "@/modules/admin/qr";
import { RefreshEvery } from "@/components/shared/refresh-every";
import { AttendanceList } from "@/modules/events/components/staff/attendance-list";
import { CheckInDesk } from "@/modules/events/components/staff/check-in-desk";
import { eventDay, staffHref } from "@/modules/events/service";
import { organizerPage } from "@/modules/events/staff-page";
import { getAttendanceRoster } from "@/modules/events/staff-queries";
import { siteOrigin } from "@/modules/meetings/origin";

export async function generateMetadata({ params }: PageProps<"/admin/events/[eventId]/check-in">): Promise<Metadata> {
  const { event } = await organizerPage((await params).eventId);
  return { title: `Check-in: ${event.title}` };
}

const CHECK_IN_PATH = "/hub/events/check-in";

/** The code for the screen, and the attendance list. */
export default async function CheckInPage({ params }: PageProps<"/admin/events/[eventId]/check-in">) {
  const { viewer, event, phase, checkIn, registered, attended } = await organizerPage((await params).eventId);
  if (phase === "draft") {
    return (
      <EmptyState
        emoji="calendar"
        tone="sun"
        title="Check-in works once the event is published"
        description="On the day of the event, you open it here and show the code on the screen."
        action={
          <Button asChild variant="outline">
            <Link href={staffHref(event.id)}>Back to the details</Link>
          </Button>
        }
      />
    );
  }

  const now = new Date();
  const [origin, roster] = await Promise.all([siteOrigin(), getAttendanceRoster(viewer, event.id)]);
  const day = eventDay(event);
  const cancelled = event.status === "cancelled";
  const url = `${origin}${CHECK_IN_PATH}?code=${event.code ?? ""}`;
  const blocked = cancelled
    ? { title: "Check-in is off", text: "This event is cancelled. Restore it to check people in." }
    : checkIn.canOpen
      ? null
      : clubDayKey(now) < clubDayKey(event.startsAt)
        ? { title: "Check-in opens on the day of the event", text: `Come back on ${day}. You'll open it for 15, 30, or 60 minutes and show the code on the screen.` }
        : { title: "Check-in is over", text: "The day of the event has passed, so the code can't be opened again. You can still mark people present below." };

  return (
    <div className="space-y-10">
      <Section id="desk" title="Check-in">
        <CheckInDesk
          eventId={event.id}
          title={event.title}
          day={eventDay(event, "short")}
          serverNow={now.getTime()}
          open={checkIn.open}
          session={
            event.code && event.checkInOpenedAt && event.checkInClosesAt
              ? { code: event.code, openedAt: event.checkInOpenedAt.toISOString(), closesAt: event.checkInClosesAt.toISOString(), url, qr: qrMatrix(url) }
              : null
          }
          blocked={blocked}
          present={attended}
          expected={registered}
          typedUrl={`${typedOrigin(origin)}${CHECK_IN_PATH}`}
        />
      </Section>
      <Section id="attendance" title="Attendance" description="Mark anyone present who couldn't use the code. They get a notification and the same XP. People who come without signing up count, too.">
        <AttendanceList
          eventId={event.id}
          entries={roster}
          blocked={cancelled ? "Attendance is closed for a cancelled event." : checkIn.canRecord ? null : `You can take attendance from ${day} on.`}
        />
      </Section>
      {checkIn.open && <RefreshEvery seconds={15} end={event.checkInClosesAt?.toISOString()} />}
    </div>
  );
}
