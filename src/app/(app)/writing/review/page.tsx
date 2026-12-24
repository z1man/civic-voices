import type { Metadata } from "next";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { RelativeTime } from "@/components/shared/relative-time";
import { Section } from "@/components/shared/section";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { parsePage } from "@/lib/text";
import { canReadShared, sharingBlockedReason } from "@/modules/writing/access";
import { DeleteReviewButton } from "@/modules/writing/components/my-review";
import { SharedPieceCard, SharingNotice } from "@/modules/writing/components/lists";
import { ReviewListHeader } from "@/modules/writing/components/page-headers";
import { REVIEW_ICONS } from "@/modules/writing/components/review-parts";
import { GENRE_META, REVIEW_FIELDS, WRITING_GENRES } from "@/modules/writing/constants";
import { listGivenReviews, listSharedPieces } from "@/modules/writing/queries";
import { parseGenre, readerHref } from "@/modules/writing/service";

export const metadata: Metadata = { title: "Give feedback · Writing Lab" };

/** What good feedback looks like, in three lines. */
function FeedbackGuide() {
  return (
    <section aria-labelledby="guide-title" className="rounded-xl bg-berry-soft/50 p-5 ring-1 ring-berry/20 ring-inset">
      <h2 id="guide-title" className="font-display text-lg font-semibold">
        Kind and specific
      </h2>
      <ul className="mt-3 grid gap-3 text-sm leading-relaxed">
        {REVIEW_FIELDS.map((field) => {
          const Icon = REVIEW_ICONS[field.name];
          return (
            <li key={field.name} className="flex gap-2.5">
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-berry-ink" />
              <span>
                <strong className="font-semibold">{field.label}.</strong> {field.hint}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm text-muted-foreground">Only the writer, you, and moderators read it. There are no scores.</p>
    </section>
  );
}

export default async function ReviewListPage({ searchParams }: PageProps<"/writing/review">) {
  const user = await requireUser();
  const params = await searchParams;
  const genre = parseGenre(params.genre);
  const [list, given] = await Promise.all([listSharedPieces(user, { genre, page: parsePage(params.page) }), listGivenReviews(user, { page: parsePage(params.given) })]);
  const blocked = sharingBlockedReason(user);
  const canRead = canReadShared(user);
  const kinds = WRITING_GENRES.filter((option) => list.counts[option] > 0 || option === genre);

  return (
    <>
      <ReviewListHeader />
      <SharingNotice reason={blocked} />

      {!canRead ? (
        <EmptyState
          icon={LockKeyhole}
          tone="berry"
          title="Shared drafts are for club members"
          description="Members share unfinished work here with each other. You can still write your own pieces privately."
          action={
            <Button asChild size="lg">
              <Link href="/writing">Go to my desk</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <div className="grid min-w-0 gap-10">
            <section aria-labelledby="drafts-title">
              <h2 id="drafts-title" className="sr-only">
                Drafts looking for readers
              </h2>
              {kinds.length > 1 && (
                <FilterChips
                  label="Kinds of writing"
                  className="mb-4"
                  chips={[
                    { label: "All", href: "/writing/review", active: !genre, count: list.counts.all },
                    ...kinds.map((option) => ({
                      label: GENRE_META[option].label,
                      href: `/writing/review?genre=${option}`,
                      active: genre === option,
                      count: list.counts[option],
                    })),
                  ]}
                />
              )}
              {list.pieces.length > 0 ? (
                <>
                  <ul className="grid gap-4 md:grid-cols-2">
                    {list.pieces.map((piece) => (
                      <li key={piece.id}>
                        <SharedPieceCard piece={piece} />
                      </li>
                    ))}
                  </ul>
                  <PaginationLinks page={list.page} totalPages={list.totalPages} basePath="/writing/review" query={{ genre: genre ?? undefined }} label="Drafts pages" className="mt-6" />
                </>
              ) : (
                <EmptyState
                  emoji="seedling"
                  tone="berry"
                  title={genre ? "No drafts of this kind right now" : "No drafts are waiting for readers"}
                  description={genre ? "Look at the other kinds, or come back in a few days." : "When a member asks for feedback, their draft shows up here. Yours could be the first."}
                  action={
                    <Button asChild size="lg" variant={genre ? "outline" : "default"}>
                      <Link href={genre ? "/writing/review" : "/writing"}>{genre ? "Show all drafts" : "Go to my desk"}</Link>
                    </Button>
                  }
                />
              )}
            </section>

            {given.reviews.length > 0 && (
              <Section id="given" title="Feedback you gave">
                <DataList aria-label="Feedback you gave">
                  {given.reviews.map((review) => (
                    <DataListItem
                      key={review.id}
                      href={review.piece ? readerHref(review.piece.draftId) : undefined}
                      title={review.piece ? review.piece.title : "A draft its writer took back"}
                      description={review.glow}
                      meta={
                        <>
                          {review.piece && (
                            <>
                              <span>{review.piece.authorName}</span>
                              <span aria-hidden>·</span>
                            </>
                          )}
                          <span>Version {review.version}</span>
                          <span aria-hidden>·</span>
                          <RelativeTime date={review.createdAt} />
                        </>
                      }
                      trailing={
                        <span className="flex flex-col items-end gap-1">
                          <StatusBadge status={review.status} label={review.status === "published" ? "Sent" : undefined} />
                          {!review.onPage && <DeleteReviewButton id={review.id} />}
                        </span>
                      }
                    />
                  ))}
                </DataList>
                <PaginationLinks
                  page={given.page}
                  totalPages={given.totalPages}
                  href={(page) => `/writing/review?${new URLSearchParams({ ...(genre && { genre }), given: String(page) })}#given`}
                  label="Pages of feedback you gave"
                  className="mt-5"
                />
              </Section>
            )}
          </div>
          <aside aria-label="How to give feedback" className="lg:sticky lg:top-20">
            <FeedbackGuide />
          </aside>
        </div>
      )}
    </>
  );
}
