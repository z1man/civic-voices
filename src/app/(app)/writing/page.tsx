import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { RelativeTime } from "@/components/shared/relative-time";
import { Section } from "@/components/shared/section";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { parsePage } from "@/lib/text";
import { sharingBlockedReason } from "@/modules/writing/access";
import { DraftList, SharingNotice } from "@/modules/writing/components/lists";
import { DeskHeader, NewDraftButton } from "@/modules/writing/components/page-headers";
import { PromptOfTheWeek } from "@/modules/writing/components/prompt-card";
import { RefreshAfterAutosave } from "@/modules/writing/components/refresh-after-autosave";
import { GENRE_META, type DraftView } from "@/modules/writing/constants";
import { getPromptOfTheWeek, listMyDrafts, listReceivedReviews, listSharedPieces, listStartedPrompts } from "@/modules/writing/queries";
import { displayTitle, draftHref, parseDraftView, readerHref, timeLabel } from "@/modules/writing/service";

export const metadata: Metadata = { title: "Writing Lab" };

const VIEWS: { id: DraftView; label: string }[] = [
  { id: "active", label: "In progress" },
  { id: "finished", label: "Finished" },
  { id: "all", label: "All" },
];

export default async function WritingDeskPage({ searchParams }: PageProps<"/writing">) {
  const user = await requireUser();
  const params = await searchParams;
  const [list, weekly, started, shared, received] = await Promise.all([
    listMyDrafts(user, { view: parseDraftView(params.view), page: parsePage(params.page) }),
    getPromptOfTheWeek(),
    listStartedPrompts(user),
    listSharedPieces(user, { onlyWaiting: true, perPage: 3 }),
    listReceivedReviews(user, 3),
  ]);

  return (
    <>
      <RefreshAfterAutosave renderId={crypto.randomUUID()} />
      <DeskHeader />
      <SharingNotice reason={sharingBlockedReason(user)} />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-8">
        <div className="grid min-w-0 grid-cols-1 gap-10">
          <Section id="my-drafts" title="Your drafts" description="Private to you. Members only see a version you choose to share.">
            {list.counts.all === 0 ? (
              <EmptyState
                emoji="writing-hand"
                tone="berry"
                title="Your desk is ready"
                description="Start with a prompt or a blank page. Write a messy first draft, save versions as it grows, and ask a reader when you want another pair of eyes."
                action={<NewDraftButton />}
                secondaryAction={
                  <Button asChild size="lg" variant="outline">
                    <Link href="/writing/prompts">Browse prompts</Link>
                  </Button>
                }
              />
            ) : (
              <>
                <FilterChips
                  label="Which drafts"
                  className="mb-3"
                  chips={VIEWS.map((view) => ({
                    label: view.label,
                    href: `/writing?view=${view.id}`,
                    active: list.view === view.id,
                    count: list.counts[view.id],
                  }))}
                />
                {list.drafts.length > 0 ? (
                  <DraftList drafts={list.drafts} label={VIEWS.find((view) => view.id === list.view)?.label ?? "Drafts"} />
                ) : (
                  <EmptyState
                    size="sm"
                    level={3}
                    emoji={list.view === "finished" ? "clapping-hands" : "writing-hand"}
                    tone="berry"
                    title={list.view === "finished" ? "Nothing finished yet" : "Nothing in progress"}
                    description={
                      list.view === "finished" ? "When a piece says what you want it to say, choose “Finish” in the editor and it moves here." : "Every piece you started is finished. What's next?"
                    }
                    action={list.view === "finished" ? undefined : <NewDraftButton />}
                  />
                )}
                <PaginationLinks page={list.page} totalPages={list.totalPages} basePath="/writing" query={{ view: list.view }} label="Drafts pages" className="mt-5" />
              </>
            )}
          </Section>

          {received.length > 0 && (
            <Section id="received" title="Feedback you received" description="Only you, the reader who wrote it, and moderators can see this.">
              <ul className="grid gap-3">
                {received.map((review) => (
                  <li key={review.id} className="group relative rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-shadow hover:shadow-md has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring/50 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <UserChip user={review.reviewer} size="sm" showUsername={false} link={false} />
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {review.isNew && <span className="rounded-full bg-accent px-1.5 py-0.5 font-semibold text-accent-foreground">New</span>}
                        <RelativeTime date={review.createdAt} />
                      </p>
                    </div>
                    <h3 className="mt-2 font-display text-base font-semibold">
                      <Link href={draftHref(review.draftId, "feedback")} className="outline-none after:absolute after:inset-0 after:rounded-xl group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4">
                        {displayTitle(review.draftTitle)}
                      </Link>
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      <span className="font-medium text-foreground">Glow:</span> {review.glow}
                    </p>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <aside aria-label="Prompt of the week and drafts to read" className="grid min-w-0 grid-cols-1 gap-8">
          {weekly && <PromptOfTheWeek prompt={weekly} draftId={started.get(weekly.id)} />}
          {shared.pieces.length > 0 && (
            <Section
              id="looking-for-readers"
              title="Looking for readers"
              actions={
                <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                  <Link href="/writing/review">
                    {shared.total > shared.pieces.length ? `All ${shared.total}` : "See all"}
                    <ArrowRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
              }
            >
              <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
                {shared.pieces.map((piece) => (
                  <li key={piece.id}>
                    <Link href={readerHref(piece.id)} className="block px-4 py-3.5 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                      <span className="block text-[0.9375rem] leading-snug font-semibold">{piece.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {piece.author.displayName} · {GENRE_META[piece.genre].label} · {timeLabel(piece.genre, piece.wordCount)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </aside>
      </div>
    </>
  );
}
