import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, Clock3, Smartphone, UserCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { RefreshAt } from "@/components/shared/refresh-at";
import { RefreshEvery } from "@/components/shared/refresh-every";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { CheckInForm } from "@/modules/events/components/check-in-form";
import { getOpenCheckIns } from "@/modules/events/queries";
import { codeFromParam } from "@/modules/events/service";
import { Countdown } from "@/modules/meetings/components/countdown";

export const metadata: Metadata = { title: "Event check-in" };

export default async function EventCheckInPage({ searchParams }: PageProps<"/hub/events/check-in">) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  const now = new Date();
  const takesPart = can(user, "rewards.earn");
  const open = takesPart ? await getOpenCheckIns(user, now) : [];
  const nextChange = open.map((event) => event.closesAt).sort((a, b) => a.getTime() - b.getTime())[0];

  return (
    <>
      <PageHeader
        size="compact"
        breadcrumb={[{ label: "Events", href: "/hub/events" }, { label: "Check in" }]}
        title="Event check-in"
        description="Enter the code on the screen at the event to record that you came."
        emoji="ticket"
        tone="sun"
      />

      {!takesPart ? (
        <EmptyState
          emoji="ticket"
          tone="sun"
          title="Check-in is for club members"
          description="Guests are welcome to read about events and see what's coming up."
          action={
            <Button asChild size="lg" variant="outline">
              <Link href="/hub/events">Back to events</Link>
            </Button>
          }
        />
      ) : (
        <div className="mx-auto grid max-w-2xl gap-6">
          <div aria-live="polite" className="grid gap-3">
            {open.length === 0 ? (
              <p className="flex items-start gap-3 rounded-xl bg-muted/60 px-4 py-3.5 text-sm text-muted-foreground">
                <Clock3 aria-hidden className="mt-0.5 size-4 shrink-0" />
                No event has check-in open right now. A leader opens it at the event, and the code works for a short time.
              </p>
            ) : (
              open.map((event) =>
                event.attended ? (
                  <p key={event.id} className="flex items-start gap-3 rounded-xl bg-leaf-soft px-4 py-3.5 text-sm text-leaf-ink ring-1 ring-leaf/30">
                    <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
                    <span>
                      You&apos;re checked in for <strong className="font-semibold">{event.title}</strong>.
                    </span>
                  </p>
                ) : (
                  <p key={event.id} className="flex items-start gap-3 rounded-xl bg-sun-soft px-4 py-3.5 text-sm ring-1 ring-sun/50">
                    <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-sun-strong motion-safe:animate-pulse" />
                    <span>
                      Check-in is open for <strong className="font-semibold">{event.title}</strong>. It closes in{" "}
                      <Countdown to={event.closesAt.toISOString()} serverNow={now.getTime()} format="clock" className="font-semibold" />.
                    </span>
                  </p>
                ),
              )
            )}
          </div>

          <section aria-label="Enter your code" className="relative overflow-hidden rounded-2xl bg-card px-5 py-8 shadow-sm ring-1 ring-foreground/8 sm:px-10 sm:py-10">
            <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-50" />
            <div className="relative">
              <CheckInForm defaultCode={codeFromParam(query.code)} />
            </div>
          </section>

          <ul className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
            <li className="flex items-start gap-3 rounded-xl bg-card px-4 py-3.5 shadow-xs ring-1 ring-foreground/8">
              <Smartphone aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
              Scanning the QR code on the screen opens this page with the code filled in.
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-card px-4 py-3.5 shadow-xs ring-1 ring-foreground/8">
              <UserCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
              No phone, or too late for the code? A club leader can mark you present.
            </li>
          </ul>
          <RefreshAt at={nextChange?.toISOString() ?? null} />
          {open.length === 0 && <RefreshEvery seconds={20} />}
        </div>
      )}
    </>
  );
}
