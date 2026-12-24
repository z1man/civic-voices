import "server-only";
import Link from "next/link";
import { ArrowRight, MessageCircleHeart } from "lucide-react";
import { ProgressRing } from "@/components/shared/progress-ring";
import { RelativeTime } from "@/components/shared/relative-time";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/text";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import type { HubWidgetProps } from "@/modules/hub/widgets";
import { GENRE_META } from "../constants";
import { getWritingDesk } from "../queries";
import { displayTitle, draftHref, goalProgress } from "../service";
import { RefreshAfterAutosave } from "./refresh-after-autosave";

/**
 * Hub widget: the piece edited last with its word goal, feedback that hasn't been opened, and members' pieces waiting
 * for a reader. Only the member's own numbers; nothing at all when there is nothing to do.
 */
export async function WritingHubWidget({ user }: HubWidgetProps) {
  const desk = await getWritingDesk(user);
  const { draft, newFeedback, waitingForReaders } = desk;
  if (!draft && !newFeedback && waitingForReaders === 0) return null;
  const goal = draft ? goalProgress(draft.wordCount, draft.wordTarget) : null;

  return (
    <HubSection id="writing-desk" title={draft || newFeedback ? "On your desk" : "Writing Lab"} href="/writing" linkLabel="My desk">
      <RefreshAfterAutosave renderId={crypto.randomUUID()} />
      <HubCard className="divide-y divide-border/70 p-0">
        {newFeedback && (
          <Link
            href={draftHref(newFeedback.draftId, "feedback")}
            className="flex items-center gap-3 px-5 py-3.5 text-sm outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
          >
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-berry-soft text-berry-ink">
              <MessageCircleHeart className="size-5" />
            </span>
            <span className="min-w-0 flex-1 font-medium">{plural(newFeedback.count, "new piece", "new pieces")} of feedback on your writing</span>
            <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        )}
        {draft && (
          <div className="p-5">
            <div className="flex items-center gap-4">
              {goal?.percent != null && (
                <ProgressRing value={goal.percent} size={52} thickness={5} tone={goal.reached ? "leaf" : "berry"} decorative>
                  <span className="text-xs">{goal.percent}%</span>
                </ProgressRing>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-display text-lg leading-tight font-semibold">{displayTitle(draft.title)}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {GENRE_META[draft.genre].label} ·{" "}
                  {draft.wordTarget ? `${draft.wordCount.toLocaleString("en-US")} of ${plural(draft.wordTarget, "word")}` : plural(draft.wordCount, "word")} ·{" "}
                  <RelativeTime date={draft.updatedAt} />
                </p>
              </div>
            </div>
            <Button asChild size="sm" className="mt-4">
              <Link href={draftHref(draft.id)}>
                {draft.wordCount === 0 ? "Start writing" : "Continue writing"}
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        )}
        {waitingForReaders > 0 && (
          <Link
            href="/writing/review"
            className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm text-muted-foreground outline-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
          >
            {waitingForReaders === 1 ? "One draft is looking for a reader" : `${waitingForReaders} drafts are looking for readers`}
            <ArrowRight aria-hidden className="size-4 shrink-0" />
          </Link>
        )}
      </HubCard>
    </HubSection>
  );
}
