import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/text";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import type { DailyChallengeStatus, PracticeSummary } from "../types";

export function PracticeHubWidget({ daily, summary }: { daily: DailyChallengeStatus; summary: PracticeSummary }) {
  if (!daily.quiz && !daily.completed && summary.attemptsCompleted === 0) return null;
  return (
    <HubSection id="practice-daily" title="Daily challenge" href="/practice" linkLabel="Quiz library">
      <HubCard className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-xl">{daily.completed ? "Today's challenge is done" : daily.quiz?.title ?? "Pick your next challenge"}</p>
          <p className="mt-2 text-sm text-muted-foreground">{plural(summary.attemptsCompleted, "practice run")} completed · {plural(summary.dailyChallengesCompleted, "daily challenge")}</p>
          {daily.completed && <p className="mt-3 flex items-center gap-2 text-sm font-medium text-leaf-ink"><CheckCircle2 aria-hidden className="size-4" />A new one arrives tomorrow.</p>}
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
