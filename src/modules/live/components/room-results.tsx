import Link from "next/link";
import { CheckCircle2, LockKeyhole, Medal, ShieldCheck, Sparkles, Trophy } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { rewardText } from "@/lib/reward-text";
import type { HostParticipant, LiveSessionView, OwnProgress, PodiumEntry } from "../types";

export function PrivateProgress({ own, total, finished }: { own: OwnProgress; total: number; finished: boolean }) {
  return (
    <section aria-label="Your private progress" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/10">
      <div className="mb-4 flex items-center gap-2 text-sm font-medium">
        <LockKeyhole aria-hidden className="size-4 text-primary" /> Your private progress
      </div>
      <dl className="grid grid-cols-3 gap-3">
        <div><dt className="text-xs text-muted-foreground">Answered</dt><dd className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{own.answeredCount}<span className="text-sm text-muted-foreground"> / {total}</span></dd></div>
        <div><dt className="text-xs text-muted-foreground">{finished ? "Correct" : "Correct, revealed"}</dt><dd className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{own.correctCount}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Revealed points</dt><dd className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{own.score.toLocaleString("en-US")}</dd></div>
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Only you and this room&apos;s host can see these results. Points appear after each reveal.</p>
      {finished && own.reward && (
        <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
          {own.reward.xp > 0 || own.reward.coins > 0 ? (
            <p className="flex items-center gap-2 text-teal-ink"><Sparkles aria-hidden className="size-4" /> Participation: {rewardText(own.reward)}</p>
          ) : <p className="text-muted-foreground">Thanks for taking part. Rewards follow account eligibility and daily limits.</p>}
          {own.reward.badgeAwarded && <p className="flex items-center gap-2"><Medal aria-hidden className="size-4 text-grape-ink" /> Your Live Quiz participation badge is ready.</p>}
          <Link href="/hub/achievements" className="inline-block rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50">View your achievements</Link>
        </div>
      )}
    </section>
  );
}

export function Podium({ entries, enabled }: { entries: PodiumEntry[]; enabled: boolean }) {
  return (
    <section aria-labelledby="live-podium-title" className="space-y-4">
      <div>
        <h2 id="live-podium-title" className="flex items-center gap-2 font-display text-2xl font-semibold">
          <Trophy aria-hidden className="size-6 text-sun-ink" /> The opt-in podium
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">Only opted-in players appear, ranked among that group—not the whole room.</p>
      </div>
      {!enabled || entries.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          tone="teal"
          title={enabled ? "Everyone's own progress still counts" : "Progress stays private"}
          description={enabled ? "There are no opted-in results to show for this room. Your own results are still yours to explore." : "The club has turned off leaderboards. Players can still see their own results."}
          size="sm"
        />
      ) : (
        <ol className="grid gap-3 sm:grid-cols-3" aria-label="Opt-in results">
          {entries.map((entry) => (
            <li key={entry.username} className="rounded-xl bg-grape-soft p-5 text-grape-ink">
              <p className="text-xs font-semibold tracking-wide uppercase">Place {entry.rank}</p>
              <p className="mt-3 break-words font-display text-xl font-semibold">{entry.displayName}</p>
              <p className="mt-1 break-all text-xs">@{entry.username}</p>
              <p className="mt-4 text-lg font-semibold tabular-nums">{entry.score.toLocaleString("en-US")} <span className="text-sm font-normal">points</span></p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function HostSummary({ participants, state }: { participants: HostParticipant[]; state: LiveSessionView["state"] }) {
  if (!participants.length) return null;
  return (
    <details className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <summary className="min-h-10 cursor-pointer rounded-sm font-semibold focus-visible:ring-3 focus-visible:ring-ring/50">
        Private host summary · {participants.length} {participants.length === 1 ? "player" : "players"}
      </summary>
      <p className="mb-4 text-xs leading-relaxed text-muted-foreground">Teaching information, not a public ranking. Use projector mode before sharing your screen.</p>
      <ul className="divide-y divide-border">
        {participants.map((participant) => (
          <li key={participant.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="break-words font-medium">{participant.displayName}</p>
              <p className="break-all text-xs text-muted-foreground">@{participant.username}</p>
            </div>
            {state === "lobby" ? (
              <span className="flex items-center gap-1 text-sm text-teal-ink"><CheckCircle2 aria-hidden className="size-4" /> Joined</span>
            ) : (
              <div className="space-y-1 text-sm tabular-nums">
                <p>{participant.correctCount} correct · {participant.answeredCount} answered · {participant.score} revealed points</p>
                {(state === "question" || state === "reveal") && <p className="text-xs text-muted-foreground">{participant.answeredCurrent ? "Answered this round" : "No answer this round"}</p>}
              </div>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function FinishedRoom({ view }: { view: LiveSessionView }) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-teal-soft p-6 text-teal-ink sm:p-8">
        <p className="text-xs font-semibold tracking-wide uppercase">Quiz complete</p>
        <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">A little more confident, together.</h2>
        <p className="mt-3 max-w-2xl leading-relaxed">
          {view.role === "player" && view.own.answeredCount === 0
            ? "You joined but didn't submit an answer this time. There's always another chance to practice."
            : "Every thoughtful attempt is practice. Take one new idea with you into your next conversation."}
        </p>
      </div>
      {view.role === "player" && <PrivateProgress own={view.own} total={view.questionCount} finished />}
      <Podium entries={view.podium} enabled={view.leaderboardEnabled} />
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg"><Link href="/practice">Keep practicing</Link></Button>
        <Button asChild variant="outline" size="lg"><Link href="/live">Back to Live Quiz</Link></Button>
      </div>
    </div>
  );
}
