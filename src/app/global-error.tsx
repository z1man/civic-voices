"use client";

import { useEffect } from "react";
import "./globals.css";

/*
 * Last-resort error page: replaces the root layout, so it brings its own document, styles and a
 * system-font fallback. Theme follows the OS (next-themes isn't running here).
 */
const DARK_TOKENS = `
@media (prefers-color-scheme: dark) {
  :root { --background:#10202d; --foreground:#eaf2f4; --card:#1c303d; --muted:#182b38; --muted-foreground:#9fb2bf;
    --primary:#63c7c4; --primary-foreground:#0b2a2e; --border:#2a4152; --sun-soft:#3a3628; color-scheme: dark; }
}`;

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <title>Something went wrong · Civic Voices</title>
        <style>{DARK_TOKENS}</style>
      </head>
      <body className="min-h-svh bg-background font-[ui-sans-serif,system-ui,sans-serif] text-foreground antialiased">
        <main className="flex min-h-svh items-center justify-center px-6 py-16">
          <div className="flex max-w-lg flex-col items-center text-center">
            <span aria-hidden className="grid size-24 place-items-center rounded-full bg-sun-soft text-5xl">
              🤔
            </span>
            <h1 className="mt-8 font-[ui-serif,Georgia,serif] text-3xl font-semibold tracking-tight">
              Civic Voices hit a snag
            </h1>
            <p className="mt-3 text-lg text-muted-foreground">
              Something unexpected went wrong. Please try again in a moment.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => retry()}
                className="inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Try again
              </button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full reload is intended after a fatal error */}
              <a
                href="/"
                className="inline-flex h-11 items-center rounded-full border border-border px-6 font-semibold transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Home page
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
