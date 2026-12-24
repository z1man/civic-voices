import Link from "next/link";
import { CheckCircle2, MessageCircleHeart, ShieldCheck } from "lucide-react";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { Emoji } from "@/components/shared/emoji";
import { ProgressRing } from "@/components/shared/progress-ring";
import { RelativeTime } from "@/components/shared/relative-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { TabNav } from "@/components/shared/tab-nav";
import { UserChip } from "@/components/shared/user-chip";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { GENRE_META } from "../constants";
import type { DraftCard, SharedCard } from "../queries";
import { displayTitle, draftHref, goalProgress, readerHref, timeLabel } from "../service";
import { GenreChip, StageChip } from "./chips";

/** Sub-pages of the Writing Lab. */
export function WritingTabs() {
  return (
    <TabNav
      label="Writing Lab"
      items={[
        { label: "My desk", href: "/writing" },
        { label: "Prompts", href: "/writing/prompts" },
        { label: "Give feedback", href: "/writing/review" },
      ]}
    />
  );
}

/** Why this account can write but not share or review (renders nothing when it can). */
export function SharingNotice({ reason, className }: { reason: string | null; className?: string }) {
  if (!reason) return null;
  return (
    <div role="note" className={cn("mb-6 flex items-start gap-3 rounded-xl bg-sun-soft p-4 text-sm leading-relaxed text-sun-ink ring-1 ring-sun/40 ring-inset", className)}>
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>{reason}</p>
    </div>
  );
}

function DraftRing({ draft }: { draft: DraftCard }) {
  const { percent, reached } = goalProgress(draft.wordCount, draft.wordTarget);
  if (percent === null) {
    return (
      <span aria-hidden className="grid size-12 place-items-center rounded-full bg-muted">
        <Emoji name={GENRE_META[draft.genre].emoji} size={26} decorative />
      </span>
    );
  }
  return (
    <ProgressRing value={percent} size={48} thickness={5} tone={reached ? "leaf" : "berry"} animate={false} decorative>
      <span className="text-xs">{percent}%</span>
    </ProgressRing>
  );
}

/** Stage, blog and feedback markers of one draft: at the end of the row, or under the text on a phone. */
function DraftMarkers({ draft, className }: { draft: DraftCard; className?: string }) {
  return (
    <span className={cn("items-center gap-1.5", className)}>
      {draft.stage !== "drafting" && !draft.onBlog && <StageChip stage={draft.stage} shareStatus={draft.shareStatus} />}
      {draft.onBlog && <span className="rounded-full bg-ink-soft px-2 py-0.5 text-xs font-semibold text-foreground">In Blog Studio</span>}
      {draft.newReviewCount > 0 ? (
        <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">{draft.newReviewCount} new</span>
      ) : (
        draft.reviewCount > 0 && <span className="text-xs text-muted-foreground">{plural(draft.reviewCount, "review")}</span>
      )}
    </span>
  );
}

const hasMarkers = (draft: DraftCard) => draft.stage !== "drafting" || draft.onBlog || draft.reviewCount > 0;

/** The writer's pieces with their progress toward the word goal. */
export function DraftList({ drafts, label }: { drafts: DraftCard[]; label: string }) {
  return (
    <DataList aria-label={label}>
      {drafts.map((draft) => (
        <DataListItem
          key={draft.id}
          href={draftHref(draft.id, draft.newReviewCount > 0 ? "feedback" : undefined)}
          leading={<DraftRing draft={draft} />}
          title={displayTitle(draft.title)}
          meta={
            <>
              <span>
                {GENRE_META[draft.genre].label} · {draft.wordTarget ? `${draft.wordCount.toLocaleString("en-US")} of ${plural(draft.wordTarget, "word")}` : plural(draft.wordCount, "word")} ·{" "}
                <span className="whitespace-nowrap">
                  {draft.finishedAt ? "Finished " : "Edited "}
                  <RelativeTime date={draft.finishedAt ?? draft.updatedAt} />
                </span>
              </span>
              {hasMarkers(draft) && <DraftMarkers draft={draft} className="mt-1 flex w-full sm:hidden" />}
            </>
          }
          description={draft.promptTitle && draft.promptTitle !== draft.title ? `Prompt: ${draft.promptTitle}` : undefined}
          trailing={hasMarkers(draft) ? <DraftMarkers draft={draft} className="hidden flex-col items-end sm:flex" /> : undefined}
        />
      ))}
    </DataList>
  );
}

/** A member's shared piece in the reading list. */
export function SharedPieceCard({ piece }: { piece: SharedCard }) {
  return (
    <article className="group relative flex h-full flex-col rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 transition-shadow hover:shadow-md has-[h3_a:focus-visible]:ring-3 has-[h3_a:focus-visible]:ring-ring/50">
      <div className="flex items-start justify-between gap-3">
        <GenreChip genre={piece.genre} />
        {piece.myReview === "published" ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-leaf-ink">
            <CheckCircle2 aria-hidden className="size-3.5" />
            You gave feedback
          </span>
        ) : piece.myReview ? (
          <StatusBadge status={piece.myReview} />
        ) : (
          !piece.hasFeedback && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-berry-ink">
              <MessageCircleHeart aria-hidden className="size-3.5" />
              No feedback yet
            </span>
          )
        )}
      </div>
      <h3 className="mt-3 font-display text-lg leading-snug font-semibold">
        <Link href={readerHref(piece.id)} className="outline-none after:absolute after:inset-0 after:rounded-xl group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4">
          {piece.title}
        </Link>
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{piece.excerpt}</p>
      {piece.focus && (
        <p className="mt-3 line-clamp-2 border-l-2 border-berry/50 pl-3 text-sm">
          <span className="font-medium">Asks:</span> {piece.focus}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-4 text-xs text-muted-foreground">
        <UserChip user={piece.author} size="xs" showUsername={false} link={false} />
        <span>
          {timeLabel(piece.genre, piece.wordCount)} · shared <RelativeTime date={piece.sharedAt} />
        </span>
      </div>
    </article>
  );
}
