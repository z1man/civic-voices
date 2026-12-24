import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Ban, CalendarPlus, UsersRound } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Markdown } from "@/components/shared/markdown";
import { ShareButton } from "@/components/shared/share-button";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { tone as toneClasses } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { EventFacts } from "@/modules/events/components/event-facts";
import { EventArt, KindPill, PhasePill } from "@/modules/events/components/pills";
import { HIDDEN_PLACE, publicAvailability } from "@/modules/events/components/public-event-card";
import { getPublicEvent } from "@/modules/events/public";
import { eventJsonLd } from "@/modules/events/seo";
import { eventPhase, hasEnded, memberHref, phaseLabel, publicHref } from "@/modules/events/service";
import { JsonLd } from "@/modules/site/components/json-ld";
import { pageMetadata } from "@/modules/site/seo";

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const event = await getPublicEvent(slug);
  if (!event) return { title: "Event not found", robots: { index: false, follow: true } };
  const title = event.status === "cancelled" ? `Cancelled: ${event.title}` : event.title;
  return pageMetadata({ title, description: event.summary || `An event by ${CLUB.name}.`, path: publicHref(event.slug) });
}

/**
 * One public event. No loading boundary sits above this page, so drafts, members-only events and typos answer with
 * a real 404 before anything streams.
 */
export default async function PublicEventPage({ params }: PageProps<"/events/[slug]">) {
  const { slug } = await params;
  const [event, viewer] = await Promise.all([getPublicEvent(slug), getCurrentUser()]);
  if (!event) notFound();

  const now = new Date();
  const timed = { ...event, status: event.status === "cancelled" ? ("cancelled" as const) : ("published" as const) };
  const phase = eventPhase(timed, now);
  const cancelled = phase === "cancelled";
  const over = hasEnded(event, now);
  const joinable = !over && (event.signUps === "open" || event.signUps === "waitlist");
  const spots = over ? null : publicAvailability(event);
  const canSignUp = joinable && can(viewer, "rewards.earn");
  const online = event.format === "online" || event.format === "hybrid";
  const path = publicHref(event.slug);

  return (
    <>
      <JsonLd data={eventJsonLd(event)} />
      <article>
        <header className="relative isolate overflow-hidden border-b border-border/70">
          <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 -z-10 opacity-70" />
          <div
            aria-hidden
            className={cn("pointer-events-none absolute -top-48 -right-40 -z-10 size-[34rem] rounded-full opacity-80 blur-3xl dark:opacity-45", toneClasses(event.tone).softBg)}
          />
          <Container className="pt-8 pb-10 sm:pt-12 sm:pb-14">
            <Link
              href="/events"
              className="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ArrowLeft aria-hidden className="size-4" />
              All events
            </Link>
            <div className="mt-6 flex flex-col gap-6 md:flex-row md:items-center md:justify-between md:gap-12">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <KindPill kind={event.kind} tone={event.tone} />
                  <PhasePill phase={phase} label={phaseLabel(timed, now)} />
                </div>
                <h1 className="mt-4 font-display text-4xl leading-[1.05] font-semibold tracking-[-0.03em] text-balance break-words sm:text-5xl lg:text-6xl">{event.title}</h1>
                {event.summary && <p className="mt-5 max-w-2xl text-lg text-pretty break-words text-muted-foreground sm:text-xl">{event.summary}</p>}
              </div>
              <EventArt emoji={event.emoji} tone={event.tone} size="lg" className="order-first ring-1 ring-foreground/5 ring-inset md:order-none md:size-44" />
            </div>
          </Container>
        </header>

        <Container className="grid gap-10 py-10 sm:py-14 lg:grid-cols-12 lg:items-start lg:gap-14">
          <aside aria-label="Date, place, and sign-up" className="min-w-0 lg:sticky lg:top-24 lg:col-span-5 lg:col-start-8 lg:row-start-1 xl:col-span-4 xl:col-start-9">
            <div className="rounded-2xl bg-card p-6 shadow-md ring-1 ring-foreground/8">
              {cancelled && (
                <p className="mb-5 flex items-start gap-3 rounded-xl bg-coral-soft px-4 py-3.5 text-sm ring-1 ring-coral/30">
                  <Ban aria-hidden className="mt-0.5 size-4 shrink-0 text-coral-ink" />
                  <span>
                    <strong className="font-semibold">This event is cancelled.</strong> Members can read why in the hub.
                  </span>
                </p>
              )}
              <EventFacts
                event={{ ...event, location: event.location ?? "", hasRoom: online }}
                hiddenPlace={event.format === "online" ? undefined : HIDDEN_PLACE}
                showCloses={joinable}
              />
              {!cancelled && (
                <div className="mt-5 border-t border-border/70 pt-5">
                  {over ? (
                    <p className="text-sm text-muted-foreground">
                      This event is over.{" "}
                      <Link href={viewer ? memberHref(event.slug) : "/events"} className="font-semibold text-primary underline-offset-4 hover:underline">
                        {viewer ? "Open it in the hub" : "See what's coming up"}
                      </Link>
                    </p>
                  ) : (
                    <>
                      {spots && <p className="font-semibold">{spots}</p>}
                      <p className="mt-1 text-sm text-muted-foreground">
                        {joinable ? "Members sign up in the hub. We never show who is coming." : "Ask a club leader if you have a question about this event."}
                      </p>
                      <Button asChild size="lg" className="mt-4 h-12 w-full text-base">
                        <Link href={memberHref(event.slug)}>
                          {viewer ? (canSignUp ? "Sign up in the hub" : "Open it in the hub") : joinable ? "Member sign-up" : "Member page"}
                          <ArrowRight aria-hidden data-icon="inline-end" />
                        </Link>
                      </Button>
                    </>
                  )}
                </div>
              )}
              {!cancelled && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {!over && (
                    <Button asChild variant="outline" className="h-10 flex-1">
                      <a href={`${path}/calendar.ics`} download>
                        <CalendarPlus aria-hidden data-icon="inline-start" />
                        Add to calendar
                      </a>
                    </Button>
                  )}
                  <ShareButton title={event.title} path={path} size="default" className="h-10 flex-1" />
                </div>
              )}
            </div>
            {!viewer && (
              <p className="mt-4 px-1 text-sm text-muted-foreground">
                Not a member yet?{" "}
                <Link href="/join" className="font-semibold text-primary underline-offset-4 hover:underline">
                  How to join the club
                </Link>
              </p>
            )}
          </aside>

          <div className="min-w-0 space-y-10 lg:col-span-7 lg:row-start-1 xl:col-span-8">
            <section aria-labelledby="about-title">
              <h2 id="about-title" className="mb-4 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                {over || cancelled ? "About this event" : "What to expect"}
              </h2>
              {event.description ? (
                <Markdown source={event.description} size="lg" />
              ) : (
                <p className="text-lg text-muted-foreground">{event.summary || "The organizers will add more details here."}</p>
              )}
            </section>
            {event.familyNote && (
              <section aria-labelledby="families-title" className="flex items-start gap-4 rounded-2xl bg-sky-soft/60 p-6 ring-1 ring-sky/30">
                <UsersRound aria-hidden className="mt-1 size-6 shrink-0 text-sky-ink" />
                <div className="min-w-0">
                  <h2 id="families-title" className="font-display text-xl font-semibold">
                    For families
                  </h2>
                  <p className="mt-1.5 break-words whitespace-pre-line text-muted-foreground">{event.familyNote}</p>
                </div>
              </section>
            )}
          </div>
        </Container>
      </article>
    </>
  );
}
