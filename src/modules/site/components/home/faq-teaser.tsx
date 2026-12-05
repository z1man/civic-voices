import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { advisorMailto, FAQ_TEASER_IDS, findFaqItems } from "../../content";
import { FaqAccordion } from "../faq-accordion";
import { Reveal } from "../reveal";

/** Home FAQ teaser: the four most-asked questions and a path to the full FAQ. */
export function FaqTeaser() {
  return (
    <section aria-labelledby="faq-teaser-title">
      <Container className="py-20 sm:py-28">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Emoji name="red-question-mark" size={56} decorative className="-rotate-12" />
            <p className="mt-5 text-xs font-semibold tracking-[0.16em] text-sky-ink uppercase">FAQ</p>
            <h2 id="faq-teaser-title" className="mt-3 font-display text-[2rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-[2.5rem] lg:text-5xl">
              Questions, answered
            </h2>
            <p className="mt-4 max-w-md text-base text-muted-foreground sm:text-lg">
              The things students and families ask most. Still curious? Reach out to {CLUB.advisor.name}, the club{" "}
              {CLUB.advisor.title.toLowerCase()}.
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Button asChild variant="outline" className="h-10 rounded-full px-4">
                <Link href="/faq">
                  All questions
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
              <Button asChild variant="ghost" className="h-10 rounded-full px-4">
                <a href={advisorMailto()}>
                  <Mail aria-hidden data-icon="inline-start" />
                  Email {CLUB.advisor.name}
                </a>
              </Button>
            </div>
          </div>
          <Reveal>
            <FaqAccordion items={findFaqItems(FAQ_TEASER_IDS)} type="single" openFirst />
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
