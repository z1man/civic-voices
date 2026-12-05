import { Mail } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { advisorMailto, FAQ_GROUPS } from "@/modules/site/content";
import { FaqAccordion } from "@/modules/site/components/faq-accordion";
import { JsonLd } from "@/modules/site/components/json-ld";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { faqJsonLd, pageMetadata } from "@/modules/site/seo";

export const metadata = pageMetadata({
  title: "FAQ",
  description: `Answers for students and families about ${CLUB.name}: joining, meetings, the members hub, and how we keep members safe.`,
  path: "/faq",
});

export default function FaqPage() {
  return (
    <>
      <JsonLd data={faqJsonLd(FAQ_GROUPS.flatMap((group) => group.items))} />
      <SitePageHeader
        eyebrow="FAQ"
        title="Frequently asked questions"
        description="What students and families ask most about joining, meetings, the members hub, and safety."
        emoji="red-question-mark"
        tone="sky"
      />

      <Container className="py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-16">
          <nav aria-label="FAQ topics" className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Topics</p>
            <ul className="mt-3 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
              {FAQ_GROUPS.map((group) => (
                <li key={group.id}>
                  <a
                    href={`#${group.id}`}
                    className="flex items-center gap-2.5 rounded-full bg-card px-3 py-1.5 text-sm font-medium shadow-xs ring-1 ring-foreground/8 transition-colors hover:bg-muted lg:rounded-lg lg:bg-transparent lg:px-2.5 lg:py-2 lg:shadow-none lg:ring-0"
                  >
                    <Emoji name={group.emoji} size={20} decorative />
                    {group.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0 space-y-16">
            {FAQ_GROUPS.map((group) => (
              <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-24">
                <div className="mb-3 flex items-center gap-3">
                  <span aria-hidden className={cn("grid size-11 place-items-center rounded-xl", tone(group.tone).softBg)}>
                    <Emoji name={group.emoji} size={28} decorative />
                  </span>
                  <h2 id={`${group.id}-title`} className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                    {group.title}
                  </h2>
                </div>
                <FaqAccordion items={group.items} />
              </section>
            ))}

            <section
              aria-labelledby="still-curious-title"
              className="relative overflow-hidden rounded-2xl bg-sky-soft p-6 ring-1 ring-sky/20 sm:flex sm:items-center sm:gap-6 sm:p-8"
            >
              <Emoji name="speech-balloon" size={64} decorative className="mb-4 shrink-0 -rotate-6 sm:mb-0" />
              <div className="flex-1">
                <h2 id="still-curious-title" className="font-display text-2xl font-semibold tracking-tight">
                  Still have a question?
                </h2>
                <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
                  {CLUB.advisor.name} is the club {CLUB.advisor.title.toLowerCase()} and the best person to ask.
                </p>
              </div>
              <Button asChild size="lg" className="mt-5 h-11 rounded-full px-5 sm:mt-0">
                <a href={advisorMailto()}>
                  <Mail aria-hidden data-icon="inline-start" />
                  Email {CLUB.advisor.name}
                </a>
              </Button>
            </section>
          </div>
        </div>
      </Container>
    </>
  );
}
