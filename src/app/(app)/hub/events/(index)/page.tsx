import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarPlus, Lightbulb, LockKeyhole, Settings2, Ticket } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { MyEvents, NextEvent, PastEvents, UpcomingEvents } from "@/modules/events/components/event-lists";
import { EventsTabs } from "@/modules/events/components/events-tabs";
import { EVENT_KIND_META, PAST_PREVIEW, type EventKind } from "@/modules/events/constants";
import { countIdeas, listEventsForMember, listTopIdeas } from "@/modules/events/queries";
import { ideaHref, parseKind, splitUpcoming } from "@/modules/events/service";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Events" };

const nav = APP_NAV.find((item) => item.href === "/hub/events")!;

const STEPS = [
  "Open an event and choose “Sign up”. If it's full, there may be a waitlist to join.",
  "Plans changed? Cancel your spot, and the next person in line gets it right away.",
  "At the event, check in with the code on the screen to earn XP.",
];

export default async function EventsPage({ searchParams }: PageProps<"/hub/events">) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  const now = new Date();
  const kind = parseKind(query.kind);
  const allPast = query.past === "all";
  const [{ upcoming, past, pastTotal }, ideas, ideaCounts] = await Promise.all([
    listEventsForMember(user, { now, pastLimit: allPast ? undefined : PAST_PREVIEW }),
    listTopIdeas(user),
    countIdeas(),
  ]);

  const manages = can(user, "events.manage");
  const takesPart = can(user, "rewards.earn");
  const canSuggest = can(user, "content.post");
  const mine = upcoming.filter((event) => event.mine);
  const { next, others, shown, kinds } = splitUpcoming(upcoming, kind);
  // The filter and "Show all" are separate: using one keeps the other.
  const hrefFor = (option: EventKind | null, everyPast = allPast) => {
    const params = new URLSearchParams({ ...(option ? { kind: option } : {}), ...(everyPast ? { past: "all" } : {}) });
    return `/hub/events${params.size > 0 ? `?${params}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title={nav.label}
        description="Workshops, talks, and projects with the club. Sign up, lend a hand, or suggest the next one."
        emoji={nav.emoji}
        tone={nav.tone}
        rule={false}
        className="mb-4 sm:mb-6"
        actions={
          <>
            {manages && (
              <Button asChild variant="outline">
                <Link href="/admin/events">
                  <Settings2 aria-hidden data-icon="inline-start" />
                  Manage events
                </Link>
              </Button>
            )}
            {takesPart && (
              <Button asChild variant="outline">
                <Link href="/hub/events/check-in">
                  <Ticket aria-hidden data-icon="inline-start" />
                  Check in
                </Link>
              </Button>
            )}
          </>
        }
      />
      <EventsTabs openIdeas={ideaCounts.open} />

      {upcoming.length === 0 && pastTotal === 0 ? (
        <EmptyState
          size="lg"
          emoji="confetti-ball"
          tone="sun"
          title="Nothing is planned yet"
          description={`New events show up here as soon as club leaders publish them.${canSuggest ? " What would you like to do together?" : ""}`}
          action={
            canSuggest ? (
              <Button asChild size="lg">
                <Link href="/hub/events/ideas#suggest">
                  <Lightbulb aria-hidden data-icon="inline-start" />
                  Suggest an event
                </Link>
              </Button>
            ) : undefined
          }
          secondaryAction={
            manages ? (
              <Button asChild size="lg" variant="outline">
                <Link href="/admin/events/new">
                  <CalendarPlus aria-hidden data-icon="inline-start" />
                  Plan an event
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-12">
          {next && <NextEvent event={next} now={now} canSignUp={takesPart} />}

          {mine.length > 0 && (
            <Section id="mine" title="You're signed up" description="Your spots and your places on a waitlist.">
              <MyEvents events={mine} now={now} />
            </Section>
          )}

          <div className="grid gap-x-8 gap-y-12 lg:grid-cols-12">
            <div className="min-w-0 space-y-12 lg:col-span-8">
              <Section id="upcoming" title="Coming up">
                {(kind !== null || kinds.length > 1) && (
                  <FilterChips
                    label="Kind of event"
                    className="mb-5"
                    chips={[
                      { label: "All", href: hrefFor(null), active: kind === null, count: others.length },
                      ...kinds.map((row) => ({ label: EVENT_KIND_META[row.kind].plural, href: hrefFor(row.kind), active: kind === row.kind, count: row.count })),
                    ]}
                  />
                )}
                {shown.length > 0 ? (
                  <UpcomingEvents events={shown} now={now} />
                ) : (
                  <EmptyState
                    size="sm"
                    level={3}
                    emoji={kind ? EVENT_KIND_META[kind].emoji : "calendar"}
                    tone="sun"
                    title={
                      kind
                        ? next?.kind === kind
                          ? "Nothing else of this kind yet"
                          : "Nothing of this kind is planned"
                        : next
                          ? "That's everything planned so far"
                          : "Nothing is planned right now"
                    }
                    description={
                      kind ? "Choose “All” to see everything that's coming up." : canSuggest ? "Have something in mind? Suggest it, and others can vote for it." : "New events show up here."
                    }
                    action={
                      canSuggest ? (
                        <Button asChild variant="outline">
                          <Link href="/hub/events/ideas#suggest">Suggest an event</Link>
                        </Button>
                      ) : undefined
                    }
                  />
                )}
              </Section>

              <Section
                id="past"
                title="Past events"
                description={past.length > 0 ? "What we did, with recaps from club leaders." : undefined}
                actions={
                  !allPast && pastTotal > past.length ? (
                    <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                      <Link href={`${hrefFor(kind, true)}#past`}>Show all {pastTotal}</Link>
                    </Button>
                  ) : undefined
                }
              >
                {past.length > 0 ? <PastEvents events={past} /> : <p className="text-sm text-muted-foreground">After an event, it moves here.</p>}
              </Section>
            </div>

            <aside aria-label="Ideas and how sign-ups work" className="min-w-0 space-y-6 lg:col-span-4">
              <section aria-labelledby="ideas-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
                <h2 id="ideas-title" className="flex items-center gap-2 font-display text-lg font-semibold">
                  <Lightbulb aria-hidden className="size-5 text-sun-ink" />
                  Ideas from members
                </h2>
                {ideas.length > 0 ? (
                  <ol className="mt-3 divide-y divide-border/70">
                    {ideas.map((idea) => (
                      <li key={idea.id} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                        <Link
                          href={ideaHref(idea.id)}
                          className="min-w-0 font-medium break-words underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          {idea.title}
                        </Link>
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{plural(idea.votes, "vote")}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">No open ideas right now.{canSuggest && " Yours could be the first."}</p>
                )}
                <Button asChild variant="outline" className="mt-3 w-full">
                  <Link href={ideas.length === 0 && canSuggest ? "/hub/events/ideas#suggest" : "/hub/events/ideas"}>
                    {canSuggest ? (ideas.length > 0 ? "Vote or suggest an event" : "Suggest an event") : takesPart && ideas.length > 0 ? "Vote for ideas" : "See all ideas"}
                    <ArrowRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
              </section>

              <section aria-labelledby="how-title" className="rounded-xl bg-muted/50 p-5">
                <h2 id="how-title" className="font-display text-lg font-semibold">
                  How sign-ups work
                </h2>
                <ol className="mt-3 grid gap-3 text-sm">
                  {STEPS.map((step, index) => (
                    <li key={step} className="flex gap-3">
                      <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-card text-xs font-bold ring-1 ring-foreground/8">
                        {index + 1}
                      </span>
                      <span className="text-muted-foreground">{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
                  <LockKeyhole aria-hidden className="mt-px size-3.5 shrink-0" />
                  Others see how many people signed up, never who. Only you and the club&apos;s leaders see your sign-ups.
                </p>
              </section>
            </aside>
          </div>
        </div>
      )}
    </>
  );
}
