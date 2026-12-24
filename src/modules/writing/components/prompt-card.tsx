import Link from "next/link";
import { ArrowRight, CheckCircle2, PenLine } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Bracketed } from "@/components/shared/speech-bracket";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GENRE_META } from "../constants";
import type { PromptCard as Prompt } from "../queries";
import { draftHref } from "../service";
import { GenreChip } from "./chips";

export function newDraftHref(promptId?: string): string {
  return promptId ? `/writing/new?prompt=${promptId}` : "/writing/new";
}

/** One prompt in a list. `draftId`: the viewer already started it, so offer to continue first. */
export function PromptCard({ prompt, draftId, showGenre = true }: { prompt: Prompt; draftId?: string; showGenre?: boolean }) {
  return (
    <article className="flex h-full flex-col rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
      <div className="flex items-center gap-3">
        {showGenre && <GenreChip genre={prompt.genre} />}
        <span className="text-xs text-muted-foreground">About {prompt.wordTarget} words</span>
      </div>
      <h3 className="mt-2.5 font-display text-lg leading-snug font-semibold">{prompt.title}</h3>
      <p className="mt-1.5 mb-4 text-sm leading-relaxed text-foreground/85">{prompt.prompt}</p>
      <div className="mt-auto flex flex-wrap items-center gap-2">
        {draftId ? (
          <>
            <Button asChild size="sm" variant="secondary">
              <Link href={draftHref(draftId)}>
                <CheckCircle2 aria-hidden data-icon="inline-start" />
                Continue your draft
                <span className="sr-only">: {prompt.title}</span>
              </Link>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link href={newDraftHref(prompt.id)}>
                Start again
                <span className="sr-only">: {prompt.title}</span>
              </Link>
            </Button>
          </>
        ) : (
          <Button asChild size="sm" variant="outline">
            <Link href={newDraftHref(prompt.id)}>
              <PenLine aria-hidden data-icon="inline-start" />
              Write about this
              <span className="sr-only">: {prompt.title}</span>
            </Link>
          </Button>
        )}
      </div>
    </article>
  );
}

/** The same prompt for the whole club, Monday to Sunday. */
export function PromptOfTheWeek({ prompt, draftId, className }: { prompt: Prompt; draftId?: string; className?: string }) {
  const meta = GENRE_META[prompt.genre];
  return (
    <section aria-labelledby="weekly-prompt-title" className={cn("relative overflow-hidden rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6", className)}>
      <div aria-hidden className="absolute inset-0 bg-linear-to-br from-berry-soft via-berry-soft/40 to-transparent" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold tracking-[0.14em] text-berry-ink uppercase">Prompt of the week</p>
          <Emoji name={meta.emoji} size={32} decorative />
        </div>
        <h2 id="weekly-prompt-title" className="mt-2 font-display text-xl font-semibold sm:text-2xl">
          {prompt.title}
        </h2>
        <Bracketed tone="berry" className="mt-3 block w-full">
          <span className="block text-[0.9375rem] leading-relaxed">{prompt.prompt}</span>
        </Bracketed>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <GenreChip genre={prompt.genre} />
          <span>about {prompt.wordTarget} words</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild>
            <Link href={draftId ? draftHref(draftId) : newDraftHref(prompt.id)}>
              {draftId ? "Continue your draft" : "Write about this"}
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/writing/prompts">All prompts</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
