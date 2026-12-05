import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, House } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { SpeechBracket } from "@/components/shared/speech-bracket";
import { Logo } from "@/components/site/logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found",
};

/** Branded 404 for unmatched URLs and `notFound()` calls. */
export default function NotFound() {
  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden">
      <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-80" />
      <header className="relative mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6 lg:px-8">
        <Logo />
      </header>
      <main id="main-content" tabIndex={-1} className="relative flex flex-1 items-center justify-center px-5 py-16 outline-none">
        <div className="flex max-w-xl flex-col items-center text-center">
          <div className="relative flex items-center gap-2" aria-hidden>
            <SpeechBracket className="h-20" tone="coral" />
            <span className="font-display text-[5.5rem] leading-none font-semibold tracking-[-0.04em] text-foreground/90 tabular-nums sm:text-[7rem]">
              404
            </span>
            <SpeechBracket side="close" className="h-20" tone="coral" />
            <Emoji name="compass" size={64} decorative className="absolute -top-8 -right-12 animate-float [--float-rotate:12deg]" />
          </div>
          <h1 className="mt-8 text-3xl sm:text-4xl">We couldn&apos;t find that page</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            The link may be old, or the page may have moved. Let&apos;s get you back on track.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="rounded-full px-5">
              <Link href="/">
                <House aria-hidden data-icon="inline-start" />
                Go to the home page
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-5">
              <Link href="/hub">
                <ArrowLeft aria-hidden data-icon="inline-start" />
                Open My Hub
              </Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
