import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, ChevronRight, Clock3, EyeOff, Flag, PenLine } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { ReportButton } from "@/components/shared/report-button";
import { Section } from "@/components/shared/section";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import type { ContentStatus } from "@/lib/moderation/types";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { sharingBlockedReason } from "@/modules/writing/access";
import { GenreChip } from "@/modules/writing/components/chips";
import { SharingNotice } from "@/modules/writing/components/lists";
import { ModerateButtons } from "@/modules/writing/components/moderate-buttons";
import { MyReview } from "@/modules/writing/components/my-review";
import { ReviewParts } from "@/modules/writing/components/review-parts";
import { TipList } from "@/modules/writing/components/workspace-panels";
import { GENRE_META, WRITING_REVIEW_TYPE, WRITING_SHARE_TYPE } from "@/modules/writing/constants";
import { getReaderPage, type ReaderPage, type ReviewView, type SharedPiece } from "@/modules/writing/queries";
import { draftHref, parseVersionNumber, timeLabel } from "@/modules/writing/service";

const load = cache(async (draftId: string, version: number | null) => {
  const user = await requireUser();
  return { user, page: await getReaderPage(user, draftId, version) };
});

export async function generateMetadata({ params, searchParams }: PageProps<"/writing/review/[draftId]">): Promise<Metadata> {
  const { page } = await load((await params).draftId, parseVersionNumber((await searchParams).version));
  return { title: page?.piece ? `${page.piece.title} · Writing Lab` : "Give feedback · Writing Lab" };
}

/** Numbers in the margin, so a reader can point to "paragraph 3". Pure CSS: the text itself stays untouched. */
const NUMBERED = cn(
  "[counter-reset:paragraph] [&_.prose-civic>p]:relative [&_.prose-civic>p]:[counter-increment:paragraph]",
  "[&_.prose-civic>p]:before:absolute [&_.prose-civic>p]:before:-left-7 [&_.prose-civic>p]:before:w-5 [&_.prose-civic>p]:before:text-right sm:[&_.prose-civic>p]:before:-left-9",
  "[&_.prose-civic>p]:before:font-sans [&_.prose-civic>p]:before:text-xs [&_.prose-civic>p]:before:leading-[1.72rem] [&_.prose-civic>p]:before:text-muted-foreground [&_.prose-civic>p]:before:tabular-nums",
  "[&_.prose-civic>p]:before:content-[counter(paragraph)]",
);

function Flags({ flags }: { flags: string[] }) {
  if (flags.length === 0) return null;
  return (
    <ul aria-label="Automatic text check" className="flex flex-wrap gap-1.5">
      {flags.map((flag) => (
        <li key={flag} className="inline-flex items-center gap-1 rounded-full bg-coral-soft px-2 py-0.5 text-xs font-semibold text-coral-ink ring-1 ring-coral/30 ring-inset">
          <Flag aria-hidden className="size-3" />
          {TEXT_FLAG_LABELS[flag as TextFlag] ?? flag}
        </li>
      ))}
    </ul>
  );
}

const CHANGE_AND_SHARE = "Members can't open it. Change it in your draft, then share it again: a moderator will take another look.";

/** What writers read above their own version. The notice "Not approved" brings them here, so it says what to do next. */
const OWN_NOTES: Record<ContentStatus, [lead: string, text: string]> = {
  published: ["This is what readers see.", "Every member can read this version until you take it back."],
  pending: ["This is what readers will see.", "A moderator reads it first. Until then only you and moderators can open it."],
  hidden: ["A moderator hid this version.", CHANGE_AND_SHARE],
  rejected: ["This version wasn't approved.", CHANGE_AND_SHARE],
};

/** Who can see this right now, for the writer and for moderators. Readers don't need it: they are reading it. */
function VisibilityNote({ page, piece }: { page: ReaderPage; piece: SharedPiece }) {
  if (page.isOwn) {
    const [lead, text] = OWN_NOTES[piece.status];
    return (
      <div role="note" className="mb-6 flex flex-col gap-3 rounded-xl bg-berry-soft/60 p-4 text-sm ring-1 ring-berry/25 ring-inset sm:flex-row sm:items-center sm:justify-between">
        <p className="leading-relaxed">
          <strong className="font-semibold">{lead}</strong> {text}
        </p>
        <Button asChild size="sm" variant="outline" className="shrink-0">
          <Link href={draftHref(page.draftId)}>
            <ArrowLeft aria-hidden data-icon="inline-start" />
            Back to my draft
          </Link>
        </Button>
      </div>
    );
  }
  if (!page.canModerate || (piece.current && piece.status === "published")) return null;
  const Icon = piece.status === "pending" && piece.current ? Clock3 : EyeOff;
  return (
    <div role="note" className="mb-6 flex items-start gap-3 rounded-xl bg-sun-soft p-4 text-sm leading-relaxed text-sun-ink ring-1 ring-sun/40 ring-inset">
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>
        {!piece.current
          ? "Someone reported this version, and the writer has taken it back or shared a newer one. Members can't open it. You can read it while the report is open."
          : piece.status === "pending"
            ? "This draft is waiting for approval. Members can't read it yet."
            : "Members can't read this draft right now."}
      </p>
    </div>
  );
}

function ModeratorReview({ review }: { review: ReviewView }) {
  return (
    <li id={`review-${review.id}`} className="scroll-mt-24 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 target:ring-2 target:ring-primary/50">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <UserChip user={review.reviewer} size="sm" showRole />
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <StatusBadge status={review.status} />
          <span>
            Version {review.version} · <RelativeTime date={review.createdAt} />
          </span>
        </p>
      </div>
      <ReviewParts review={review} />
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
        <Flags flags={review.flags} />
        {review.canModerate && <ModerateButtons type={WRITING_REVIEW_TYPE} id={review.id} status={review.status} noun="feedback" version={review.fingerprint} />}
      </div>
    </li>
  );
}

function Piece({ page, piece }: { page: ReaderPage; piece: SharedPiece }) {
  return (
    <div className="grid min-w-0 gap-5">
      {piece.focus && (
        <section aria-labelledby="focus-title" className="rounded-xl bg-berry-soft/60 p-4 ring-1 ring-berry/25 ring-inset sm:p-5">
          <h2 id="focus-title" className="font-sans text-sm font-semibold tracking-normal text-berry-ink">
            {page.isOwn ? "You ask your readers" : `${page.author.displayName} asks`}
          </h2>
          <p className="mt-1 font-display text-lg leading-relaxed break-words whitespace-pre-line">{piece.focus}</p>
        </section>
      )}
      <article aria-label={piece.title} className="rounded-xl bg-card py-6 pr-5 pl-10 shadow-xs ring-1 ring-foreground/8 sm:py-8 sm:pr-10 sm:pl-14">
        <Markdown source={piece.body} className={cn("break-words")} />
      </article>
      <div className="flex flex-wrap items-center gap-2">
        {page.canModerate && piece.current && (
          <>
            <StatusBadge status={piece.status} />
            <ModerateButtons type={WRITING_SHARE_TYPE} id={piece.shareId} status={piece.status} noun="draft" version={piece.fingerprint} />
          </>
        )}
        <Flags flags={piece.flags} />
        {!page.isOwn && piece.current && <ReportButton targetType={WRITING_SHARE_TYPE} targetId={piece.shareId} noun="draft" className="ml-auto" />}
      </div>
      {page.prompt && (
        <details className="group/prompt rounded-xl bg-card px-5 py-3 ring-1 ring-foreground/8">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-md text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden className="size-4 transition-transform group-open/prompt:rotate-90" />
            The prompt behind this piece: {page.prompt.title}
          </summary>
          <p className="mt-1 mb-2 text-sm leading-relaxed text-muted-foreground">{page.prompt.prompt}</p>
        </details>
      )}
    </div>
  );
}

export default async function ReaderPageRoute({ params, searchParams }: PageProps<"/writing/review/[draftId]">) {
  const { user, page } = await load((await params).draftId, parseVersionNumber((await searchParams).version));
  if (!page) notFound();
  const { piece } = page;
  const breadcrumb = [
    { label: "Writing Lab", href: "/writing" },
    page.isOwn ? { label: "My draft", href: draftHref(page.draftId) } : { label: "Give feedback", href: "/writing/review" },
    { label: piece?.title ?? "Feedback" },
  ];
  const others = page.otherReviews.length > 0 && (
    <Section
      id="all-feedback"
      title={piece ? "Feedback from others" : "Feedback that needs a decision"}
      description="Only moderators see this part. Readers never see each other's feedback."
      className="mt-10"
    >
      <ul className="grid gap-4">
        {page.otherReviews.map((review) => (
          <ModeratorReview key={review.id} review={review} />
        ))}
      </ul>
    </Section>
  );

  if (!piece) {
    return (
      <>
        <PageHeader size="compact" title="Feedback on a private draft" description="The writer has taken this piece back, so its text is private again." emoji="speech-balloon" tone="berry" breadcrumb={breadcrumb} />
        {others}
      </>
    );
  }
  const genre = GENRE_META[piece.genre];
  const blocked = !page.isOwn && !page.canReview && piece.current && piece.status === "published" ? sharingBlockedReason(user) : null;

  return (
    <>
      <PageHeader size="compact" title={piece.title} emoji={genre.emoji} tone={genre.tone} breadcrumb={breadcrumb}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <UserChip user={page.author} size="sm" showUsername={false} />
          <GenreChip genre={piece.genre} />
          <span>
            {plural(piece.wordCount, "word")} · {timeLabel(piece.genre, piece.wordCount)}
          </span>
          <span>
            Version {piece.version}, shared <RelativeTime date={piece.sharedAt} />
          </span>
        </div>
      </PageHeader>
      <VisibilityNote page={page} piece={piece} />
      <SharingNotice reason={blocked} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className={NUMBERED}>
          <Piece page={page} piece={piece} />
        </div>
        <aside aria-label="Your feedback" className="grid min-w-0 gap-5">
          {page.canReview && (
            <section aria-labelledby="my-feedback-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
              <h2 id="my-feedback-title" className="font-display text-xl font-semibold">
                {page.myReview ? "Your feedback" : "Your turn"}
              </h2>
              {!page.myReview && (
                <p className="mt-1 mb-4 text-sm leading-relaxed text-muted-foreground">
                  Read it once without stopping. Then tell {page.author.displayName} what you noticed. The numbers in the margin help you point to a paragraph.
                </p>
              )}
              <div className={page.myReview ? "mt-3" : undefined}>
                <MyReview draftId={page.draftId} version={piece.version} writerName={page.author.displayName} review={page.myReview} />
              </div>
            </section>
          )}
          {!page.canReview && !page.isOwn && piece.current && piece.status === "published" && (
            <EmptyState icon={PenLine} tone="berry" size="sm" variant="card" title="Reading only for now" description="You can read shared drafts. Giving feedback opens later, see the note above." />
          )}
          <section className="rounded-xl bg-berry-soft/40 p-5 ring-1 ring-berry/15 ring-inset">
            <TipList title={page.isOwn ? "What readers are asked to look for" : `What to look for in ${genre.noun}`} tips={genre.readerCues} />
          </section>
        </aside>
      </div>
      {others}
    </>
  );
}
