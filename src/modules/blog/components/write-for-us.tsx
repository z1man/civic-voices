import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";

/** Closing band on /blog: who writes the blog, how posts are reviewed, and a way in for members. */
export function WriteForUs({ canWrite, signedIn }: { canWrite: boolean; signedIn: boolean }) {
  return (
    <section aria-labelledby="write-for-us-title" className="border-t border-border/70 bg-muted/30">
      <Container className="py-12 sm:py-14">
        <div className="relative grid gap-6 overflow-hidden rounded-3xl bg-midnight p-6 text-paper shadow-md sm:p-10 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center md:gap-10">
          <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-60 [--pattern-color:rgb(255_255_255/0.12)]" />
          <Emoji name="writing-hand" size={72} decorative className="relative -rotate-6" />
          <div className="relative min-w-0">
            <p className="text-xs font-semibold tracking-[0.16em] text-sun uppercase">Written by members</p>
            <h2 id="write-for-us-title" className="mt-2 font-display text-2xl leading-snug font-semibold tracking-tight text-balance sm:text-3xl">
              Every post is read with care before it&apos;s published
            </h2>
            <p className="mt-3 max-w-2xl text-[0.9375rem] text-paper/75 sm:text-base">
              Members draft posts in Blog Studio. Student leaders and {CLUB.advisor.name} review each one, and we only ever show a
              writer&apos;s display name — never contact details or photos.
            </p>
          </div>
          {(canWrite || !signedIn) && (
            <Button asChild size="lg" className="relative rounded-full bg-paper px-5 text-midnight hover:bg-paper/90">
              <Link href={canWrite ? "/studio/blog/new" : "/login?next=%2Fstudio%2Fblog"}>
                {canWrite ? "Write a post" : "Member sign in"}
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </div>
      </Container>
    </section>
  );
}
