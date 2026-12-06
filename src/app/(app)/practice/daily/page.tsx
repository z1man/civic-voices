import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { StartQuizButton } from "@/modules/practice/components/start-button";
import { getDailyChallengeStatus } from "@/modules/practice/queries";

export const metadata: Metadata = { title: "Daily challenge" };

export default async function Page() {
  const viewer = await requireUser();
  const now = new Date();
  const daily = await getDailyChallengeStatus(viewer.id, now);
  return (
    <>
      <PageHeader title="One small challenge, a little more confidence." eyebrow={formatClub(now, "EEEE, MMMM d")}
        description="A fresh quiz each day in club time (Pacific). Learn at your own pace; your results stay private."
        emoji="bullseye" tone="sky" breadcrumb={[{ label: "Practice", href: "/practice" }, { label: "Daily challenge" }]} />
      {daily.completed && daily.attemptId ? (
        <div className="max-w-3xl rounded-2xl bg-leaf-soft p-6 sm:p-8">
          <CheckCircle2 aria-hidden className="size-10 text-leaf-ink" />
          <h2 className="mt-4 font-display text-2xl">You showed up for yourself today.</h2>
          <p className="mt-3 text-muted-foreground">Today&apos;s challenge is complete. Review the explanations or explore another topic just for practice.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild><Link href={`/practice/attempt/${daily.attemptId}`}>Review my answers</Link></Button>
            <Button asChild variant="outline"><Link href="/practice">More practice</Link></Button>
          </div>
        </div>
      ) : daily.quiz ? (
        <div className="max-w-3xl rounded-2xl bg-card p-6 shadow-xs ring-1 ring-border sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-sky-ink">Today&apos;s pick</p>
          <h2 className="mt-3 font-display text-3xl">{daily.quiz.title}</h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">{daily.quiz.description}</p>
          <p className="my-6 text-sm text-muted-foreground">{daily.quiz.questionCount} questions · No timer · {can(viewer, "rewards.earn") ? "A once-a-day completion bonus" : "Guests practice without rewards"}</p>
          <StartQuizButton quizId={daily.quiz.id} mode="daily" label="Take today's challenge" />
        </div>
      ) : <EmptyState emoji="bullseye" title="Today's challenge is not ready" description="Your club leaders will publish more quizzes soon. You can explore the rest of the learning library in the meantime."
        action={<Button asChild><Link href="/learn">Explore courses</Link></Button>} />}
    </>
  );
}
