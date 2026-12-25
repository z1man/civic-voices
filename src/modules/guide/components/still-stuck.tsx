import Link from "next/link";
import { Mail, MessageSquareHeart } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { advisorMailto } from "@/modules/site/content";
import type { ChapterId } from "../types";

/** What to do when the guide doesn't answer it. The advisor is the one the others ask, so she gets another address. */
export function StillStuck({ chapter }: { chapter?: ChapterId }) {
  const forAdvisor = chapter === "advisor";
  return (
    <section aria-labelledby="still-stuck-title" className="relative overflow-hidden rounded-2xl bg-sky-soft p-6 ring-1 ring-sky/20 sm:flex sm:items-center sm:gap-6 sm:p-8 print:hidden">
      <Emoji name="speech-balloon" size={56} decorative className="mb-4 shrink-0 -rotate-6 sm:mb-0" />
      <div className="flex-1">
        <h2 id="still-stuck-title" className="font-display text-2xl font-semibold tracking-tight">
          Still stuck?
        </h2>
        {forAdvisor ? (
          <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
            Ask the person who looks after the website, or write what&apos;s missing with <span className="font-medium text-foreground">Feedback</span>.
            The answer comes back to you there.
          </p>
        ) : (
          <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
            Ask {CLUB.advisor.name} or a club leader at a meeting, or write to <span className="font-medium break-words text-foreground">{CLUB.advisor.email}</span>.
            Families can also look at the{" "}
            <Link href="/faq" className="font-medium text-primary underline underline-offset-4">
              frequently asked questions
            </Link>
            .
          </p>
        )}
      </div>
      <Button asChild size="lg" className="mt-5 h-11 rounded-full px-5 sm:mt-0">
        {forAdvisor ? (
          <Link href="/feedback/new">
            <MessageSquareHeart aria-hidden data-icon="inline-start" />
            Send feedback
          </Link>
        ) : (
          <a href={advisorMailto()}>
            <Mail aria-hidden data-icon="inline-start" />
            Email {CLUB.advisor.name}
          </a>
        )}
      </Button>
    </section>
  );
}
