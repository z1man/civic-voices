"use client";

import { useEffect } from "react";
import Link from "next/link";
import { House, RotateCcw } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Logo } from "@/components/site/logo";
import { Button } from "@/components/ui/button";

/** Root error boundary (errors in layouts/pages below the root layout). */
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden">
      <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-80" />
      <header className="relative mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6 lg:px-8">
        <Logo />
      </header>
      <main id="main-content" tabIndex={-1} className="relative flex flex-1 items-center justify-center px-5 py-16 outline-none">
        <div className="flex max-w-xl flex-col items-center text-center">
          <span className="grid size-28 place-items-center rounded-full bg-sun-soft ring-8 ring-background/70">
            <Emoji name="thinking-face" size={72} decorative className="animate-float" />
          </span>
          <h1 className="mt-8 text-3xl sm:text-4xl">Something went sideways</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            We hit an unexpected snag. Try again — and if it keeps happening, let a club leader or the advisor know.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button size="lg" className="rounded-full px-5" onClick={() => retry()}>
              <RotateCcw aria-hidden data-icon="inline-start" />
              Try again
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-5">
              <Link href="/">
                <House aria-hidden data-icon="inline-start" />
                Home page
              </Link>
            </Button>
          </div>
          {digest && <p className="mt-6 font-mono text-xs text-muted-foreground">Error reference: {digest}</p>}
        </div>
      </main>
    </div>
  );
}
