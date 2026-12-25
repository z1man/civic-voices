import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, Clock3, Smartphone, UserCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { RefreshEvery } from "@/components/shared/refresh-every";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { CheckInForm } from "@/modules/meetings/components/check-in-form";
import { Countdown } from "@/modules/meetings/components/countdown";
import { getOpenCheckIns } from "@/modules/meetings/queries";
import { codeFromParam, formatMeetingDate } from "@/modules/meetings/service";

export const metadata: Metadata = { title: "Check in" };

export default async function CheckInPage({ searchParams }: PageProps<"/meetings/check-in">) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  const now = new Date();
  const canAttend = can(user, "rewards.earn");
  const open = canAttend ? await getOpenCheckIns(user, now) : [];
  const code = codeFromParam(query.code);

  return (
    <>
      <PageHeader
        size="compact"
        breadcrumb={[{ label: "Meetings", href: "/meetings" }, { label: "Check in" }]}
        title="Check in"
        description="Enter the code shown on the screen at the meeting to record your attendance."
        emoji="ticket"
        tone="sun"
      />

      {!canAttend ? (
        <EmptyState
          emoji="ticket"
          tone="sun"
          title="Check-in is for club members"
          description="Guests are welcome to follow the schedule and read agendas and minutes."
          action={
            <Button asChild size="lg" variant="outline">
              <Link href="/meetings">Back to meetings</Link>
            </Button>
          }
        />
      ) : (
        <div className="mx-auto grid max-w-2xl gap-6">
          <div aria-live="polite" className="grid gap-3">
            {open.length === 0 ? (
              <p className="flex items-start gap-3 rounded-xl bg-muted/60 px-4 py-3.5 text-sm text-muted-foreground">
                <Clock3 aria-hidden className="mt-0.5 size-4 shrink-0" />
                No check-in is open right now. Codes appear on the screen during a meeting and only work for a short time.
              </p>
            ) : (
              open.map((meeting) =>
                meeting.attended ? (
                  <p key={meeting.id} className="flex items-start gap-3 rounded-xl bg-leaf-soft px-4 py-3.5 text-sm text-leaf-ink ring-1 ring-leaf/30">
                    <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
                    <span>
                      You&apos;re checked in for <strong className="font-semibold">{meeting.title}</strong> ({formatMeetingDate(meeting.startsAt, "short")}). Nice!
                    </span>
                  </p>
                ) : (
                  <p key={meeting.id} className="flex items-start gap-3 rounded-xl bg-sun-soft px-4 py-3.5 text-sm ring-1 ring-sun/50">
                    <span aria-hidden className="mt-1 size-2 shrink-0 rounded-full bg-sun-strong motion-safe:animate-pulse" />
                    <span>
                      Check-in is open for <strong className="font-semibold">{meeting.title}</strong> ({formatMeetingDate(meeting.startsAt, "short")}) —
                      closes in{" "}
                      <Countdown to={meeting.closesAt.toISOString()} serverNow={now.getTime()} format="clock" refreshOnEnd className="font-semibold" />.
                    </span>
                  </p>
                ),
              )
            )}
          </div>

          <section aria-label="Enter your code" className="relative overflow-hidden rounded-2xl bg-card px-5 py-8 shadow-sm ring-1 ring-foreground/8 sm:px-10 sm:py-10">
            <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-50" />
            <div className="relative">
              <CheckInForm defaultCode={code} />
            </div>
          </section>

          <ul className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
            <li className="flex items-start gap-3 rounded-xl bg-card px-4 py-3.5 shadow-xs ring-1 ring-foreground/8">
              <Smartphone aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
              Scanning the QR code on the screen opens this page with the code filled in.
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-card px-4 py-3.5 shadow-xs ring-1 ring-foreground/8">
              <UserCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
              No phone, or the code stopped working? A club leader can mark you present.
            </li>
          </ul>
          {open.length === 0 && <RefreshEvery seconds={20} />}
        </div>
      )}
    </>
  );
}
