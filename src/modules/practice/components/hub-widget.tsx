import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import type { DailyChallengeStatus, PracticeSummary } from "../types";

export function PracticeHubWidget({ daily, summary }: { daily: DailyChallengeStatus; summary: PracticeSummary }) {
  if (!daily.quiz && !daily.completed && summary.attemptsCompleted === 0) return null;
  return (
    <HubSection id="practice-daily" title="A little practice, every day" eyebrow="Keep growing"
      emoji="bullseye" tone="sky" href="/practice" linkLabel="Quiz library">
      <HubCard className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-xl">{daily.completed ? "Today's challenge is in the books." : daily.quiz?.title ?? "Pick your next challenge"}</p>
          <p className="mt-2 text-sm text-muted-foreground">{summary.attemptsCompleted} practice runs completed · {summary.dailyChallengesCompleted} daily challenges</p>
          {daily.completed && <p className="mt-3 flex items-center gap-2 text-sm font-medium text-leaf-ink"><CheckCircle2 aria-hidden className="size-4" />A small step worth celebrating.</p>}
        </div>
        <Button asChild variant={daily.completed ? "outline" : "default"}>
          <Link href={daily.completed && daily.attemptId ? `/practice/attempt/${daily.attemptId}` : "/practice/daily"}>
            {daily.completed ? "Review my answers" : "Today's challenge"}
          </Link>
        </Button>
      </HubCard>
    </HubSection>
  );
}
