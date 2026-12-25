import Link from "next/link";
import { ArrowRight, CirclePause, Mail, ShieldCheck } from "lucide-react";
import { ChapterLabel } from "@/components/shared/chapter-label";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { getSetting } from "@/lib/settings";
import { tone, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { advisorMailto, FAQ_GROUPS } from "@/modules/site/content";
import { FaqAccordion } from "@/modules/site/components/faq-accordion";
import { InviteCodeForm } from "@/modules/site/components/invite-code-form";
import { Reveal } from "@/modules/site/components/reveal";
import { SafetyPromiseList } from "@/modules/site/components/safety-promise";
import { SiteHeading } from "@/modules/site/components/site-heading";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

const { advisor, grades } = CLUB;

export const metadata = pageMetadata({
  title: "Join",
  description: `${CLUB.name} is open to students in grades ${grades.min}–${grades.max} at ${CLUB.school}. Joining is by invite: talk to ${advisor.name}, get a code, and create your account.`,
  path: "/join",
});

type Step = { title: string; body: React.ReactNode; emoji: string; tone: Tone; action?: React.ReactNode };

/** If settings can't be read, keep the page useful — the sign-up page re-checks anyway. */
async function registrationIsOpen(): Promise<boolean> {
  try {
    return await getSetting("registrationOpen");
  } catch (error) {
    console.error("[join] Could not read registration setting", error);
    return true;
  }
}

export default async function JoinPage() {
  const open = await registrationIsOpen();
  const gradeList = Array.from({ length: grades.max - grades.min + 1 }, (_, i) => grades.min + i);
  const joiningFaq = FAQ_GROUPS.find((group) => group.id === "joining")?.items ?? [];

  const steps: Step[] = [
    {
      title: `Talk to ${advisor.name}`,
      body: (
        <>
          {advisor.name} is the club {advisor.title.toLowerCase()}. Let her know you&apos;d like to join — in person or by email.
        </>
      ),
      emoji: "waving-hand",
      tone: "sun",
      action: (
        <a href={advisorMailto(`Joining ${CLUB.name}`)} className="inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline">
          <Mail aria-hidden className="size-4" />
          Email {advisor.name}
        </a>
      ),
    },
    {
      title: "Get your invite code",
      body: (
        <>
          You&apos;ll receive an invite code that looks like{" "}
          <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.8125rem] tracking-wider text-foreground">CIVIC-XXXX-XXXX</span>. Keep
          it to yourself — it&apos;s your ticket in.
        </>
      ),
      emoji: "ticket",
      tone: "coral",
    },
    {
      title: "Create your account",
      body: <>Enter the code, choose a username and display name, and pick an avatar. It takes about a minute — no email or photo needed.</>,
      emoji: "sparkles",
      tone: "teal",
      action: (
        <Link href="/signup" className="inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline">
          Go to sign-up
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      ),
    },
  ];

  return (
    <>
      <SitePageHeader
        eyebrow="Join"
        title={`Join ${CLUB.name}`}
        description={`Open to students in grades ${grades.min}–${grades.max} at ${CLUB.school}. Joining is by invite — here's how it works.`}
        emoji="ticket"
        tone="coral"
        actions={
          <Button asChild variant="outline" size="lg" className="h-11 rounded-full bg-card/70 px-5">
            <Link href="/signup">
              I have a code
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        }
      />

      <Container className="py-12 sm:py-16">
        {!open && (
          <div role="status" className="mb-10 flex items-start gap-3 rounded-xl bg-sun-soft px-4 py-3.5 text-sm ring-1 ring-sun/40 sm:px-5">
            <CirclePause aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
            <p>
              <span className="font-semibold">New sign-ups are paused right now</span> — usually between terms. You can still talk to{" "}
              {advisor.name} about joining, and use your code once sign-ups reopen.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-14">
          <div className="min-w-0 space-y-12">
            <section aria-labelledby="who-title" className="relative overflow-hidden rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-8">
              <Emoji name="school" size={64} decorative className="absolute top-6 right-6 hidden -rotate-6 sm:block" />
              <h2 id="who-title" className="font-sans text-xs font-semibold tracking-[0.14em] text-coral-ink uppercase">
                Who can join
              </h2>
              <p className="mt-3 max-w-md font-display text-2xl leading-snug font-semibold tracking-tight sm:text-[1.75rem]">
                Students in grades {grades.min}–{grades.max} at {CLUB.school}
              </p>
              <ul aria-label="Grades" className="mt-5 flex flex-wrap gap-2">
                {gradeList.map((grade) => (
                  <li
                    key={grade}
                    className="grid h-11 min-w-11 place-items-center rounded-xl bg-coral-soft px-3 font-display text-lg font-semibold text-coral-ink tabular-nums"
                  >
                    <span>
                      <span className="sr-only">Grade </span>
                      {grade}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-[0.9375rem] text-muted-foreground">
                No experience needed — the club is a supportive space to build confidence in writing, public speaking, and community
                engagement.
              </p>
            </section>

            <section aria-labelledby="steps-title">
              <h2 id="steps-title" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Three steps to join
              </h2>
              <ol className="mt-8 space-y-4">
                {steps.map((step, i) => {
                  const t = tone(step.tone);
                  return (
                    <li key={step.title}>
                      <Reveal delay={i * 80}>
                        <div className="relative flex gap-5 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:gap-6 sm:p-6">
                          <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-2xl sm:size-16", t.softBg)}>
                            <Emoji name={step.emoji} size={40} decorative />
                          </span>
                          <div className="min-w-0">
                            <ChapterLabel number={i + 1} label="Step" tone={step.tone} />
                            <h3 className="mt-1.5 font-display text-xl font-semibold tracking-tight sm:text-2xl">{step.title}</h3>
                            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted-foreground">{step.body}</p>
                            {step.action && <p className="mt-3 text-sm">{step.action}</p>}
                          </div>
                        </div>
                      </Reveal>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start" aria-label="Sign up and contact">
            <section
              aria-labelledby="have-code-title"
              className="relative overflow-hidden rounded-2xl bg-sun p-6 text-on-sun shadow-md sm:p-7"
            >
              <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 opacity-60 [--pattern-color:rgb(16_40_63/0.14)]" />
              <div className="relative">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold tracking-[0.16em] uppercase">Ready?</p>
                    <h2 id="have-code-title" className="mt-1 font-display text-2xl font-semibold tracking-tight">
                      Have a code?
                    </h2>
                  </div>
                  <Emoji name="rocket" size={52} decorative className="-rotate-12" />
                </div>
                <InviteCodeForm disabled={!open} className="mt-5" />
              </div>
            </section>

            <section aria-labelledby="families-title" className="rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-7">
              <div className="flex items-center gap-2.5">
                <ShieldCheck aria-hidden className="size-5 text-teal-ink" />
                <h2 id="families-title" className="font-display text-xl font-semibold">
                  For parents &amp; guardians
                </h2>
              </div>
              <p className="mt-2.5 text-[0.9375rem] text-muted-foreground">
                Students under 13 can start learning right away. Posting and turning in class work open once {advisor.name} has a
                parent&apos;s or guardian&apos;s permission in writing, by email or on a signed note.
              </p>
              <ul className="mt-4 space-y-2 text-sm font-semibold">
                <li>
                  <Link href="/privacy" className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline">
                    Privacy notice
                    <ArrowRight aria-hidden className="size-3.5" />
                  </Link>
                </li>
                <li>
                  <Link href="/guidelines" className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline">
                    Community guidelines
                    <ArrowRight aria-hidden className="size-3.5" />
                  </Link>
                </li>
              </ul>
              <Button asChild variant="outline" className="mt-5 w-full rounded-full">
                <a href={advisorMailto()}>
                  <Mail aria-hidden data-icon="inline-start" />
                  Email {advisor.name}
                </a>
              </Button>
              {/* On a shared computer without a mail program, the button does nothing. */}
              <p className="mt-2.5 text-center text-sm break-words text-muted-foreground">{advisor.email}</p>
            </section>
          </aside>
        </div>

        <section aria-labelledby="join-safety-title" className="mt-20 sm:mt-24">
          <SiteHeading
            id="join-safety-title"
            eyebrow="Our safety promise"
            tone="teal"
            title="A safe place to speak up"
            description="Every member account comes with the same protections."
          />
          <SafetyPromiseList columns={3} />
        </section>

        {joiningFaq.length > 0 && (
          <section aria-labelledby="join-faq-title" className="mt-20 sm:mt-24">
            <SiteHeading
              id="join-faq-title"
              eyebrow="FAQ"
              tone="sky"
              title="Questions about joining"
              actions={
                <Button asChild variant="outline" className="rounded-full">
                  <Link href="/faq">
                    All questions
                    <ArrowRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
              }
            />
            <FaqAccordion items={joiningFaq} />
          </section>
        )}
      </Container>
    </>
  );
}
