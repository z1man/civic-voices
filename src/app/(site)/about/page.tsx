import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { RoleBadge } from "@/components/shared/role-badge";
import { SpeechBracket } from "@/components/shared/speech-bracket";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { advisorMailto, CLUB_VALUES, DESCRIPTION_SENTENCES, MISSION_STATEMENT } from "@/modules/site/content";
import { JoinBand } from "@/modules/site/components/join-band";
import { PillarsSection } from "@/modules/site/components/pillars-section";
import { Reveal } from "@/modules/site/components/reveal";
import { SafetyPromiseList } from "@/modules/site/components/safety-promise";
import { SiteHeading } from "@/modules/site/components/site-heading";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { termName, termRangeLabel } from "@/modules/site/schedule";
import { pageMetadata } from "@/modules/site/seo";

const { advisor, studentLeader, schedule, grades } = CLUB;
const city = CLUB.city.split(",")[0];

export const metadata = pageMetadata({
  title: "About",
  description: `${DESCRIPTION_SENTENCES[0]} Meet the club's leaders, connections, and values.`,
  path: "/about",
});

function initials(name: string): string {
  return name
    .replace(/^(Mr|Ms|Mrs|Mx|Dr)\.\s+/, "")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const CONNECTIONS = [
  { text: CLUB.connections[0], emoji: "fountain-pen", tone: "grape" as const, label: "Writing workshops" },
  { text: CLUB.connections[1], emoji: "classical-building", tone: "leaf" as const, label: "Community service" },
];

export default function AboutPage() {
  const [lede, ...rest] = DESCRIPTION_SENTENCES;
  const glance = [
    { label: "School", value: CLUB.school },
    { label: "Grades", value: `${grades.min}–${grades.max}` },
    { label: "Meetings", value: `${schedule.weekdayLabel}, ${schedule.timeLabel}` },
    { label: "Term", value: `${termName()} · ${termRangeLabel()}` },
    { label: "Club type", value: CLUB.category },
  ];
  const people = [
    {
      name: advisor.name,
      role: "admin" as const,
      title: advisor.title,
      text: `The club ${advisor.title.toLowerCase()} — the person to contact about joining, invite codes, and anything families need to know.`,
      tone: "teal" as const,
      contact: true,
    },
    {
      name: studentLeader.name,
      role: "leader" as const,
      title: studentLeader.title,
      text: "Student leaders help run club activities and keep the members hub kind and safe.",
      tone: "sun" as const,
      contact: false,
    },
  ];

  return (
    <>
      <SitePageHeader
        eyebrow="About the club"
        title={`About ${CLUB.name}`}
        description={lede}
        emoji="megaphone"
        tone="teal"
      />

      <section aria-labelledby="mission-title">
        <Container className="py-16 sm:py-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] lg:gap-16">
            <div>
              <h2 id="mission-title" className="font-sans text-xs font-semibold tracking-[0.16em] text-coral-ink uppercase">
                Our mission
              </h2>
              <Reveal>
                <p className="mt-5 font-display text-[1.6rem] leading-[1.3] font-medium tracking-[-0.015em] text-pretty sm:text-[2rem]">
                  <SpeechBracket className="mr-3 mb-1 inline-block h-[0.95em] align-baseline" />
                  {MISSION_STATEMENT}
                </p>
              </Reveal>
              <div className="mt-8 max-w-2xl space-y-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                {rest.slice(0, -1).map((sentence) => (
                  <p key={sentence}>{sentence}</p>
                ))}
              </div>
            </div>

            <Reveal delay={100}>
              <aside aria-labelledby="glance-title" className="rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <h2 id="glance-title" className="font-display text-xl font-semibold">
                    At a glance
                  </h2>
                  <Emoji name="school" size={40} decorative />
                </div>
                <dl className="mt-4 divide-y divide-border/70">
                  {glance.map((item) => (
                    <div key={item.label} className="py-3">
                      <dt className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{item.label}</dt>
                      <dd className="mt-0.5 text-[0.9375rem] font-semibold">{item.value}</dd>
                    </div>
                  ))}
                </dl>
                <Button asChild variant="outline" className="mt-4 w-full rounded-full">
                  <Link href="/schedule">
                    Meeting schedule
                    <ArrowRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
              </aside>
            </Reveal>
          </div>
        </Container>
      </section>

      <PillarsSection />

      <section aria-labelledby="people-title">
        <Container className="py-16 sm:py-24">
          <SiteHeading id="people-title" eyebrow="Leadership" tone="sun" title="The people behind the club" />
          <ul className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {people.map((person, i) => {
              const t = tone(person.tone);
              return (
                <li key={person.name}>
                  <Reveal delay={i * 80} className="h-full">
                    <article className="relative flex h-full flex-col overflow-hidden rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:flex-row sm:items-start sm:gap-6 sm:p-8">
                      <span aria-hidden className={cn("absolute -top-16 -right-16 size-48 rounded-full opacity-70", t.softBg)} />
                      <span
                        aria-hidden
                        className={cn(
                          "relative grid size-20 shrink-0 place-items-center rounded-full font-display text-3xl font-semibold tracking-tight ring-4 ring-card",
                          t.strong,
                        )}
                      >
                        {initials(person.name)}
                      </span>
                      <div className="relative mt-5 min-w-0 sm:mt-0">
                        <RoleBadge role={person.role} label={person.title} />
                        <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight">{person.name}</h3>
                        <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">{person.text}</p>
                        {person.contact && (
                          <Button asChild variant="outline" className="mt-5 rounded-full">
                            <a href={advisorMailto()}>
                              <Mail aria-hidden data-icon="inline-start" />
                              Email {person.name}
                            </a>
                          </Button>
                        )}
                      </div>
                    </article>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="connections-title">
        <Container className="py-16 sm:py-24">
          <SiteHeading
            id="connections-title"
            eyebrow="Connections"
            tone="grape"
            title="Learning from our community"
            description={`Two connections shape what members do — in workshops and around ${city}.`}
          />
          <ul className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {CONNECTIONS.map((connection, i) => {
              const t = tone(connection.tone);
              return (
                <li key={connection.text}>
                  <Reveal delay={i * 80} className="h-full">
                    <article className="relative isolate h-full overflow-hidden rounded-2xl bg-card p-7 shadow-xs ring-1 ring-foreground/8 sm:p-9">
                      <span aria-hidden className={cn("absolute inset-0 -z-10", t.gradient)} />
                      <Emoji name={connection.emoji} size={72} decorative className="rotate-6 drop-shadow-[0_10px_12px_rgb(16_40_63/0.15)]" />
                      <p className={cn("mt-6 text-xs font-semibold tracking-[0.16em] uppercase", t.text)}>{connection.label}</p>
                      <h3 className="mt-2 font-display text-2xl leading-snug font-semibold tracking-tight text-balance sm:text-[1.75rem]">
                        {connection.text}
                      </h3>
                    </article>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="values-title">
        <Container className="py-16 sm:py-24">
          <SiteHeading id="values-title" eyebrow="What we value" tone="berry" title="How we show up for each other" />
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CLUB_VALUES.map((value, i) => {
              const t = tone(value.tone);
              return (
                <li key={value.title}>
                  <Reveal delay={i * 70} className="h-full">
                    <div className="group h-full rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
                      <span aria-hidden className={cn("grid size-14 place-items-center rounded-2xl", t.softBg)}>
                        <Emoji name={value.emoji} size={36} decorative className="transition-transform duration-300 group-hover:-rotate-6" />
                      </span>
                      <h3 className="mt-5 font-display text-xl font-semibold tracking-tight">{value.title}</h3>
                      <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">{value.text}</p>
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="about-safety-title">
        <Container className="py-16 sm:py-24">
          <SiteHeading
            id="about-safety-title"
            eyebrow="Safety"
            tone="teal"
            title="How we keep members safe"
            description={`Members are students in grades ${grades.min}–${grades.max}, so the members hub is built around privacy and care.`}
            actions={
              <>
                <Button asChild variant="outline" className="rounded-full">
                  <Link href="/privacy">Privacy notice</Link>
                </Button>
                <Button asChild variant="ghost" className="rounded-full">
                  <Link href="/guidelines">Community guidelines</Link>
                </Button>
              </>
            }
          />
          <div className="rounded-2xl bg-teal-soft p-6 ring-1 ring-teal/15 sm:p-10">
            <SafetyPromiseList columns={3} />
          </div>
        </Container>
      </section>

      <JoinBand />
    </>
  );
}
