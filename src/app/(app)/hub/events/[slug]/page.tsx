import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Ban, CalendarPlus, CircleCheck, Eye, LockKeyhole, Settings2, Ticket, UsersRound } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { RefreshAt } from "@/components/shared/refresh-at";
import { RefreshEvery } from "@/components/shared/refresh-every";
import { Section } from "@/components/shared/section";
import { ShareButton } from "@/components/shared/share-button";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { EventFacts } from "@/modules/events/components/event-facts";
import { HelperRoles } from "@/modules/events/components/helper-roles";
import { OnlineRoom } from "@/modules/events/components/online-room";
import { AttendedPill, AudiencePill, CheckInPill, HelpingPill, MySignUpPill, PhasePill } from "@/modules/events/components/pills";
import { SignUpPanel } from "@/modules/events/components/sign-up-panel";
import { EVENT_KIND_META } from "@/modules/events/constants";
import { getEventForMember, getEventTitle } from "@/modules/events/queries";
import { eventDay, eventPhase, memberHref, phaseLabel, publicHref, signUpState, staffHref } from "@/modules/events/service";
import { Countdown } from "@/modules/meetings/components/countdown";

export async function generateMetadata({ params }: PageProps<"/hub/events/[slug]">): Promise<Metadata> {
  const [user, { slug }] = await Promise.all([requireUser(), params]);
  return { title: (await getEventTitle(user, slug)) ?? "Event" };
}

export default async function EventPage({ params }: PageProps<"/hub/events/[slug]">) {
  const [user, { slug }] = await Promise.all([requireUser(), params]);
  const now = new Date();
  const event = await getEventForMember(user, slug, now);
  if (!event) notFound();

  const phase = eventPhase(event, now);
  const state = signUpState(event, event.registered, now);
  const over = phase === "ended";
  const cancelled = phase === "cancelled";
  const draft = phase === "draft";
  const ahead = phase === "upcoming" || phase === "today";
  const takesPart = can(user, "rewards.earn");
  const signUpsRunning = state === "open" || state === "waitlist" || state === "full";
  const calendarHref = `${memberHref(event.slug)}/calendar.ics`;

  const helpBlocked = draft
    ? "Members can pick a role once the event is published."
    : !ahead
      ? null
      : event.mine?.status === "registered"
        ? null
        : !takesPart
          ? "Helper roles are for club members."
          : event.mine
            ? "You can pick a role once you have a spot."
            : "Helpers need a spot at the event. Sign up first, then pick a role.";

  return (
    <>
      <PageHeader
        size="compact"
        breadcrumb={[{ label: "Events", href: "/hub/events" }, { label: event.title }]}
        eyebrow={EVENT_KIND_META[event.kind].label}
        title={event.title}
        description={event.summary}
        emoji={event.emoji}
        tone={event.tone}
        actions={
          <>
            {can(user, "events.manage") && (
              <Button asChild variant="outline">
                <Link href={staffHref(event.id)}>
                  <Settings2 aria-hidden data-icon="inline-start" />
                  Manage
                </Link>
              </Button>
            )}
            {event.audience === "public" && !draft && !cancelled && <ShareButton title={event.title} path={publicHref(event.slug)} size="default" />}
            {(ahead || phase === "live") && (
              <Button asChild variant="outline">
                <a href={calendarHref} download>
                  <CalendarPlus aria-hidden data-icon="inline-start" />
                  Add to calendar
                </a>
              </Button>
            )}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <PhasePill phase={phase} label={phaseLabel(event, now)} />
          {event.checkInOpen && !event.attended && <CheckInPill />}
          {event.mine && !over && !cancelled && <MySignUpPill mine={event.mine} />}
          {!over && !cancelled && <HelpingPill roles={event.helping} />}
          {event.attended && <AttendedPill />}
          {event.audience === "public" && <AudiencePill audience="public" />}
        </div>
      </PageHeader>

      {draft && (
        <Notice icon={Eye} tone="ink" title="This is a preview.">
          Only organizers can see this draft. Members see it like this once it&apos;s published.
        </Notice>
      )}
      {cancelled && (
        <Notice icon={Ban} tone="coral" title="This event is cancelled.">
          {event.cancelReason}
        </Notice>
      )}
      {event.checkInOpen && !event.attended && takesPart && event.checkInClosesAt && (
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-xl bg-sun-soft px-4 py-4 ring-1 ring-sun/50 sm:px-5">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-sun-strong text-on-sun">
            <Ticket className="size-5" />
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <p className="font-semibold">Check-in is open</p>
            <p className="text-sm text-muted-foreground">
              Enter the code on the screen. It closes in{" "}
              <Countdown to={event.checkInClosesAt.toISOString()} serverNow={now.getTime()} format="clock" className="font-medium text-foreground" />.
            </p>
          </div>
          <Button asChild size="lg" className="h-11 px-5">
            <Link href="/hub/events/check-in">
              Check in now
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
          <RefreshAt at={event.checkInClosesAt.toISOString()} />
        </div>
      )}
      {event.attendance && (
        <Notice icon={CircleCheck} tone="leaf" title="Thanks for coming!">
          {event.attendance.method === "code"
            ? `You checked in at ${formatClub(event.attendance.checkedInAt, "h:mm a")}.`
            : "A club leader marked you present."}
        </Notice>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <aside aria-label="Date, place, and sign-up" className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:col-span-4 lg:col-start-9 lg:row-start-1">
          <div className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-foreground/8 sm:p-6">
            <EventFacts event={event} hiddenPlace={event.hasRoom ? undefined : "Place to be announced"} showCloses={signUpsRunning} />
            <div className="mt-5 border-t border-border/70 pt-5">
              <h2 className="sr-only">Sign up</h2>
              <SignUpPanel
                key={event.id}
                eventId={event.id}
                state={state}
                capacity={event.capacity}
                standing={{
                  status: event.mine?.status ?? null,
                  position: event.mine?.position ?? null,
                  registered: event.registered,
                  waiting: event.waiting,
                }}
                helping={event.helping}
                day={eventDay(event)}
                closes={event.registrationClosesAt ? null : "You can sign up until the event starts."}
                calendarHref={calendarHref}
                canTakePart={takesPart}
              />
              {over && event.mine?.status === "registered" && !event.attended && (
                <p className="mt-3 text-sm text-muted-foreground">Were you there but didn&apos;t check in? Ask a club leader to mark you present.</p>
              )}
            </div>
          </div>
          <OnlineRoom room={event.room} serverNow={now.getTime()} endsAt={event.endsAt} />
          <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
            <LockKeyhole aria-hidden className="mt-px size-3.5 shrink-0" />
            Others see how many people signed up, never who.
          </p>
        </aside>

        <div className="min-w-0 space-y-10 lg:col-span-8 lg:row-start-1">
          {event.recap && (
            <Section id="recap" title="Recap" description="What happened, for everyone who was there and everyone who missed it.">
              <article className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
                <Markdown source={event.recap} />
              </article>
            </Section>
          )}

          <Section id="about" title={over || cancelled ? "About this event" : "What to expect"}>
            {event.description ? (
              <Markdown source={event.description} />
            ) : (
              <p className="text-muted-foreground">{event.summary || "The organizers will add more details here."}</p>
            )}
          </Section>

          {event.familyNote && (
            <section aria-labelledby="families-title" className="flex items-start gap-4 rounded-xl bg-sky-soft/60 p-5 ring-1 ring-sky/30">
              <UsersRound aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-ink" />
              <div className="min-w-0">
                <h2 id="families-title" className="font-display text-lg font-semibold">
                  For your family
                </h2>
                <p className="mt-1 text-[0.9375rem] break-words whitespace-pre-line text-muted-foreground">{event.familyNote}</p>
              </div>
            </section>
          )}

          {event.roles.length > 0 && !over && !cancelled && (
            <Section id="help" title="Lend a hand" description="Events run on helpers. Pick a job if you'd like one.">
              <HelperRoles eventId={event.id} roles={event.roles} blocked={phase === "live" ? "The event has started. Talk to a club leader about helping." : helpBlocked} />
            </Section>
          )}
        </div>
      </div>
      {ahead && <RefreshAt at={event.startsAt.toISOString()} />}
      {phase === "live" && <RefreshAt at={event.endsAt.toISOString()} />}
      {/* "Check in now" appears by itself when a leader opens check-in. */}
      {takesPart && !event.attended && !event.checkInOpen && (phase === "today" || phase === "live") && (
        <RefreshEvery seconds={20} start={event.startsAt.toISOString()} end={event.endsAt.toISOString()} />
      )}
    </>
  );
}

const NOTICE_TONES = {
  ink: { box: "bg-ink-soft ring-ink/15", icon: "text-foreground" },
  coral: { box: "bg-coral-soft ring-coral/30", icon: "text-coral-ink" },
  leaf: { box: "bg-leaf-soft ring-leaf/30", icon: "text-leaf-ink" },
} as const;

function Notice({ icon: Icon, tone, title, children }: { icon: typeof Eye; tone: keyof typeof NOTICE_TONES; title: string; children: React.ReactNode }) {
  const styles = NOTICE_TONES[tone];
  return (
    <div role="note" className={`mb-8 flex items-start gap-3 rounded-xl px-4 py-4 ring-1 sm:px-5 ${styles.box}`}>
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${styles.icon}`} />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {children && <p className="mt-0.5 text-sm break-words text-muted-foreground">{children}</p>}
      </div>
    </div>
  );
}
