import { Markdown } from "@/components/shared/markdown";
import { ProgressRing } from "@/components/shared/progress-ring";
import { formatDay } from "@/lib/dates";
import { scorePercent } from "../../service";
import type { MyWork } from "../queries";
import { resultLabel } from "../service";

/** What came back from the teacher: the score and the written feedback. Only the student and the teachers see it. */
export function ReturnedWorkCard({ returned, points }: { returned: NonNullable<MyWork["returned"]>; points: number | null }) {
  const percent = scorePercent(returned.score, points);
  return (
    <section aria-labelledby="feedback-title" className="overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-grape/35">
      <div className="flex items-center gap-4 bg-grape-soft px-5 py-4 sm:px-6">
        {percent !== null && (
          <ProgressRing value={percent} size={60} thickness={6} tone="grape" label={`Score: ${percent}%`}>
            <span className="text-xs">{percent}%</span>
          </ProgressRing>
        )}
        <div className="min-w-0">
          <h2 id="feedback-title" className="font-display text-2xl font-semibold tabular-nums">
            {resultLabel(returned.score, points)}
          </h2>
          <p className="text-sm text-muted-foreground">
            {["Returned", returned.by && `by ${returned.by}`, returned.at && `on ${formatDay(returned.at)}`].filter(Boolean).join(" ")}
          </p>
        </div>
      </div>
      <div className="px-5 py-4 sm:px-6">
        {returned.feedback.trim() ? (
          <Markdown source={returned.feedback} />
        ) : (
          <p className="text-sm text-muted-foreground">Your teacher didn&apos;t add written feedback this time.</p>
        )}
      </div>
    </section>
  );
}
