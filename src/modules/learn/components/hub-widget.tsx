import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { ProgressRing } from "@/components/shared/progress-ring";
import { Button } from "@/components/ui/button";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import type { ContinueLearning } from "../types";

export function ContinueLearningWidget({ data, showAllLink = true }: {
  data: ContinueLearning;
  /** Off on the course library itself. */
  showAllLink?: boolean;
}) {
  return (
    <HubSection id="learn-continue" title={data.mode === "continue" ? "Pick up where you left off" : "Your next chapter"}
      href={showAllLink ? "/learn" : undefined} linkLabel="All courses">
      <HubCard className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div aria-hidden className={cn("grid size-16 shrink-0 place-items-center rounded-2xl", tone(data.course.tone).softBg)}>
          <Emoji name={data.course.emoji} size={44} decorative />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{data.course.title}</p>
          <h3 className="mt-1 font-display text-xl font-semibold">{data.lesson.title}</h3>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>Lesson {data.lesson.number} of {data.totalLessons}</span>
            <span className="inline-flex items-center gap-1"><Clock3 aria-hidden className="size-3.5" />{data.lesson.minutes} min</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          {data.completedLessons > 0 && (
            <ProgressRing value={data.completedLessons} max={data.totalLessons} tone={data.course.tone}
              label="Your completed lessons" size={48} thickness={4}>
              <span className="text-xs">{data.completedLessons}/{data.totalLessons}</span>
            </ProgressRing>
          )}
          <Button asChild>
            <Link href={data.href}>{data.mode === "continue" ? "Continue" : "Start learning"}<ArrowRight aria-hidden /></Link>
          </Button>
        </div>
      </HubCard>
    </HubSection>
  );
}
