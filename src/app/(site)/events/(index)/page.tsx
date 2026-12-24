import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, UserPlus } from "lucide-react";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { Highlight } from "@/components/shared/highlight";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { getCurrentUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { PastPublicEvents, PublicEventCard, WeeklyMeetingsCard } from "@/modules/events/components/public-event-card";
import { getPublicEventsPage } from "@/modules/events/public";
import { SiteHeading } from "@/modules/site/components/site-heading";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

export const metadata: Metadata = pageMetadata({
  title: "Events",
  description: `Workshops, talks, and community projects by ${CLUB.name}, a student club for ${CLUB.grades.label.toLowerCase()} in ${CLUB.city}. See what's coming up.`,
  path: "/events",
});

const FAMILY_FACTS = [
  { title: "Who can come", text: "Events are for club members." },
  { title: "How sign-ups work", text: "Members sign up in the members' hub. We never show who is coming, only how many spots are left." },
  { title: "What to know before you go", text: "When there's something to plan for, like a ride home or a form to sign, the event's page has a note for families." },
];

export default async function PublicEventsPage() {
  const [{ upcoming, past }, viewer] = await Promise.all([getPublicEventsPage(), getCurrentUser()]);

  return (
    <>
      <SitePageHeader
        eyebrow="Events"
        title={
          <>
            What&apos;s coming <Highlight>up</Highlight>
          </>
        }
        description="Workshops, talks, and community projects that members plan and run together."
        emoji="confetti-ball"
        tone="sun"
        actions={
          <Button asChild size="lg" variant={viewer ? "default" : "outline"} className="h-11 rounded-full px-5">
            <Link href="/hub/events">
              {viewer ? "Open events in your hub" : "Members: sign in to sign up"}
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        }
      />

      <Container className="py-12 sm:py-16">
        <section aria-labelledby="upcoming-title">
          <h2 id="upcoming-title" className="sr-only">
            Upcoming events
          </h2>
          {upcoming.length > 0 ? (
            <ul className={cn("grid grid-cols-1 gap-5 sm:grid-cols-2", upcoming.length > 1 && "lg:grid-cols-3")}>
              {upcoming.map((event) => (
                <li key={event.slug}>
                  <PublicEventCard event={event} />
                </li>
              ))}
              <li>
                <WeeklyMeetingsCard />
              </li>
            </ul>
          ) : (
            <div className="grid gap-5 lg:grid-cols-3">
              <EmptyState
                className="lg:col-span-2"
                emoji="calendar"
                tone="sun"
                level={3}
                title="No public events are planned right now"
                description={`New ones appear here. The club also meets on ${CLUB.schedule.weekdayLabel}.`}
                action={
                  <Button asChild variant="outline" className="rounded-full">
                    <Link href="/join">
                      <UserPlus aria-hidden data-icon="inline-start" />
                      How to join the club
                    </Link>
                  </Button>
                }
              />
              <WeeklyMeetingsCard />
            </div>
          )}
        </section>

        <section aria-labelledby="families-title" className="mt-16 rounded-3xl bg-sky-soft/50 p-6 ring-1 ring-sky/25 sm:mt-20 sm:p-10">
          <h2 id="families-title" className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            For families
          </h2>
          <dl className="mt-6 grid gap-6 md:grid-cols-3 md:gap-8">
            {FAMILY_FACTS.map((fact) => (
              <div key={fact.title}>
                <dt className="font-semibold">{fact.title}</dt>
                <dd className="mt-1.5 text-[0.9375rem] text-pretty text-muted-foreground">{fact.text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-muted-foreground">
            Questions about an event? Read the{" "}
            <Link href="/faq" className="font-semibold text-primary underline-offset-4 hover:underline">
              FAQ
            </Link>{" "}
            or see{" "}
            <Link href="/privacy" className="font-semibold text-primary underline-offset-4 hover:underline">
              how we protect members&apos; privacy
            </Link>
            .
          </p>
        </section>

        {past.length > 0 && (
          <section aria-labelledby="past-title" className="mt-16 sm:mt-20">
            <SiteHeading id="past-title" eyebrow="Looking back" title="Recent events" tone="sun" className="mb-6 sm:mb-8" />
            <PastPublicEvents events={past} />
          </section>
        )}
      </Container>
    </>
  );
}
