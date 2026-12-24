"use client";

import Link from "next/link";
import { ChevronRight, GitCompareArrows, History, MessageCircleHeart } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RelativeTime } from "@/components/shared/relative-time";
import { ReportButton } from "@/components/shared/report-button";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { GENRE_META, WRITING_LIMITS, WRITING_REVIEW_TYPE, type WorkspacePanel, type WritingGenre } from "../constants";
import type { MyDraft, PromptCard, ReceivedReview, VersionSummary } from "../queries";
import { ReviewParts } from "./review-parts";

const EYEBROW = "font-sans text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase";

export function TipList({ title, tips, heading: Heading = "h3", className }: { title: string; tips: readonly string[]; heading?: "h2" | "h3"; className?: string }) {
  return (
    <div className={className}>
      <Heading className={EYEBROW}>{title}</Heading>
      <ul className="mt-2 grid gap-2 text-sm leading-relaxed">
        {tips.map((tip) => (
          <li key={tip} className="flex gap-2.5">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-berry" />
            {tip}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PromptPanel({ prompt, genre }: { prompt: PromptCard | null; genre: WritingGenre }) {
  const meta = GENRE_META[genre];
  if (!prompt) {
    return (
      <div className="grid gap-5">
        <TipList title={`Tips for ${meta.noun}`} tips={meta.tips} />
        <p className="text-sm text-muted-foreground">
          Looking for an idea?{" "}
          <Link href="/writing/prompts" className="font-medium text-primary underline-offset-4 hover:underline">
            Browse the prompts
          </Link>
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <div>
        <h3 className={EYEBROW}>The prompt</h3>
        <p className="mt-2 border-l-[3px] border-berry pl-3 font-display text-base leading-relaxed">{prompt.prompt}</p>
      </div>
      <TipList title="Tips for this prompt" tips={prompt.tips} />
      <details className="group/more">
        <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1 rounded-md text-sm font-medium text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <ChevronRight aria-hidden className="size-4 transition-transform group-open/more:rotate-90" />
          More tips for {meta.noun}
        </summary>
        <TipList title={`Tips for ${meta.noun}`} tips={meta.tips} className="mt-2" />
      </details>
    </div>
  );
}

/** One piece of approved feedback, as its writer reads it. */
export function ReceivedReviewCard({ review, onCompare }: { review: ReceivedReview; onCompare?: () => void }) {
  return (
    <article id={`feedback-${review.id}`} aria-label={`Feedback from ${review.reviewer.displayName}`} className="scroll-mt-24 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <UserChip user={review.reviewer} size="sm" showUsername={false} />
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {review.isNew && <span className="rounded-full bg-accent px-1.5 py-0.5 font-semibold text-accent-foreground">New</span>}
          <span>
            Version {review.version} · <RelativeTime date={review.createdAt} />
          </span>
        </p>
      </header>
      <ReviewParts review={review} compact />
      <footer className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-border/60 pt-2">
        {onCompare ? (
          <Button type="button" variant="ghost" size="sm" onClick={onCompare} className="-ml-2 text-muted-foreground">
            <GitCompareArrows aria-hidden data-icon="inline-start" />
            What changed since version {review.version}
          </Button>
        ) : (
          <span />
        )}
        <ReportButton targetType={WRITING_REVIEW_TYPE} targetId={review.id} noun="feedback" iconOnly />
      </footer>
    </article>
  );
}

function PanelEmpty({ icon: Icon, title, children }: { icon: typeof History; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
      <Icon aria-hidden className="mx-auto size-6 text-muted-foreground" strokeWidth={1.75} />
      <h3 className="mt-2 font-display text-base font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-balance text-muted-foreground">{children}</p>
    </div>
  );
}

function FeedbackPanel({ reviews, versions, shared, onCompare }: { reviews: ReceivedReview[]; versions: VersionSummary[]; shared: boolean; onCompare: (number: number) => void }) {
  if (reviews.length === 0) {
    return (
      <PanelEmpty icon={MessageCircleHeart} title="No feedback yet">
        {shared
          ? "Your piece is out there. When a reader sends a glow, a grow, and a question, you'll find them here."
          : "Choose “Ask for feedback” when you want other members to read this. Their notes show up here, only for you."}
      </PanelEmpty>
    );
  }
  const kept = new Set(versions.map((version) => version.number));
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">Only you, the reader who wrote it, and moderators can see this feedback.</p>
      {reviews.map((review) => (
        <ReceivedReviewCard key={review.id} review={review} onCompare={kept.has(review.version) ? () => onCompare(review.version) : undefined} />
      ))}
    </div>
  );
}

function VersionsPanel({
  versions,
  sharedVersion,
  onCompare,
  onRestore,
}: {
  versions: VersionSummary[];
  sharedVersion: number | null;
  onCompare: (number: number) => void;
  onRestore?: (number: number) => unknown;
}) {
  if (versions.length === 0) {
    return (
      <PanelEmpty icon={History} title="No versions yet">
        Save a version before a big change. You can compare it with your text or go back to it later.
      </PanelEmpty>
    );
  }
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">Copies of your text, only for you. The latest {WRITING_LIMITS.versions} are kept.</p>
      <ol className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {versions.map((version) => (
          <li key={version.number} className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="font-sans text-sm font-semibold tracking-normal">Version {version.number}</h3>
              {version.number === sharedVersion ? (
                <span className="rounded-full bg-sky-soft px-2 py-0.5 text-xs font-semibold text-sky-ink">With readers</span>
              ) : (
                version.wasShared && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Was shared</span>
              )}
            </div>
            {version.note && <p className="mt-0.5 text-sm break-words">{version.note}</p>}
            <p className="mt-0.5 text-xs text-muted-foreground">
              <RelativeTime date={version.createdAt} /> · {plural(version.wordCount, "word")}
            </p>
            <div className="mt-1.5 -ml-2 flex gap-1">
              <Button type="button" variant="ghost" size="sm" aria-label={`Compare version ${version.number}`} onClick={() => onCompare(version.number)}>
                Compare
              </Button>
              {onRestore && (
                <ConfirmDialog
                  title={`Go back to version ${version.number}?`}
                  description="The text you have now is saved as a version first, so nothing gets lost."
                  confirmLabel="Restore it"
                  trigger={
                    <Button type="button" variant="ghost" size="sm" aria-label={`Restore version ${version.number}`}>
                      Restore
                    </Button>
                  }
                  onConfirm={() => onRestore(version.number)}
                />
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export type WorkspacePanelsProps = {
  draft: Pick<MyDraft, "prompt" | "reviews" | "versions" | "share">;
  genre: WritingGenre;
  panel: WorkspacePanel;
  onPanelChange: (panel: WorkspacePanel) => void;
  /** New feedback the writer hasn't opened yet. */
  newFeedback: number;
  onCompare: (number: number) => void;
  /** Left out while the piece is finished and can't be changed. Returns the action's result. */
  onRestore?: (number: number) => unknown;
  className?: string;
};

/** Prompt and tips, feedback, and versions: next to the text on a wide screen, in a sheet on a phone. */
export function WorkspacePanels({ draft, genre, panel, onPanelChange, newFeedback, onCompare, onRestore, className }: WorkspacePanelsProps) {
  const tabs: { id: WorkspacePanel; label: string; count: number; attention?: boolean }[] = [
    { id: "prompt", label: draft.prompt ? "Prompt" : "Tips", count: 0 },
    { id: "feedback", label: "Feedback", count: newFeedback || draft.reviews.length, attention: newFeedback > 0 },
    { id: "versions", label: "Versions", count: draft.versions.length },
  ];
  return (
    <Tabs value={panel} onValueChange={(value) => onPanelChange(value as WorkspacePanel)} className={cn("gap-4", className)}>
      <TabsList className="w-full" aria-label="Help for this piece">
        {tabs.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id} className="text-muted-foreground">
            {tab.label}
            {tab.count > 0 && (
              <span className={cn("min-w-5 rounded-full px-1 text-center text-xs leading-5 font-semibold tabular-nums", tab.attention ? "bg-accent text-accent-foreground" : "bg-foreground/8")}>
                {tab.count}
                {tab.attention && <span className="sr-only"> new</span>}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="prompt">
        <PromptPanel prompt={draft.prompt} genre={genre} />
      </TabsContent>
      <TabsContent value="feedback">
        <FeedbackPanel reviews={draft.reviews} versions={draft.versions} shared={draft.share?.status === "published"} onCompare={onCompare} />
      </TabsContent>
      <TabsContent value="versions">
        <VersionsPanel versions={draft.versions} sharedVersion={draft.share?.version ?? null} onCompare={onCompare} onRestore={onRestore} />
      </TabsContent>
    </Tabs>
  );
}
