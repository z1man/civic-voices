import { Markdown } from "@/components/shared/markdown";
import { ReportButton } from "@/components/shared/report-button";
import { Badge } from "@/components/ui/badge";
import { formatClub } from "@/lib/time";
import { EVALUATION_RUBRIC } from "../content";
import type { FeedbackView } from "../queries";
import { DeleteFeedbackButton } from "./delete-buttons";
import { PrivateStatus } from "./private-status";

export function FeedbackCard({ feedback, viewerId }: { feedback: FeedbackView; viewerId: string }) {
  return <article id={`feedback-${feedback.id}`} className="scroll-mt-24 space-y-5 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="font-display text-lg font-semibold">{feedback.authorName}&apos;s feedback</h3>
        <p className="mt-1 text-xs text-muted-foreground">@{feedback.authorUsername} · {formatClub(feedback.updatedAt, "MMM d, yyyy")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">Private review</Badge><PrivateStatus status={feedback.status} />{feedback.authorId !== viewerId && <ReportButton targetType="speech_feedback" targetId={feedback.id} noun="feedback" />}</div>
    </header>
    <dl className="grid gap-3 rounded-xl bg-muted/50 p-4 sm:grid-cols-2 lg:grid-cols-3">
      {EVALUATION_RUBRIC.criteria.map((criterion) => <div key={criterion.id}>
        <dt className="text-xs text-muted-foreground">{criterion.label}</dt>
        <dd className="mt-1 text-sm font-medium">{criterion.levels.find((level) => level.score === feedback.ratings[criterion.id])?.label ?? "Not rated"}</dd>
      </div>)}
    </dl>
    {(["glow", "grow", "example"] as const).map((field) => <div key={field} className="space-y-2">
      <h4 className="text-sm font-semibold">{field === "glow" ? "Glow · keep doing this" : field === "grow" ? "Grow · something to try" : "A moment that mattered"}</h4>
      <Markdown source={feedback[field]} size="sm" />
    </div>)}
    {feedback.authorId === viewerId && <DeleteFeedbackButton id={feedback.id} />}
  </article>;
}
