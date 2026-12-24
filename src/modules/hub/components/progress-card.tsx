import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { ProgressRing } from "@/components/shared/progress-ring";
import type { EarnedBadge } from "@/lib/badges";
import type { UserStats } from "@/lib/economy";
import { formatNumber, plural, progressLabel, type BadgeStatus } from "../service";
import { HubCard } from "./hub-section";
import { GoalBar } from "./rail-cards";

/**
 * The member's private progress in one card: level ring, weekly streak, newest badges and the closest badge to
 * earn. Only rendered for the member themselves (never on other people's profiles).
 */
export function ProgressCard({
  stats,
  badges,
  totalBadges,
  goal,
}: {
  stats: UserStats;
  /** Earned badges, newest first. */
  badges: EarnedBadge[];
  totalBadges: number;
  goal: BadgeStatus | null;
}) {
  const remaining = Math.max(0, stats.xpForNextLevel - stats.xpIntoLevel);
  const streak = stats.weeklyStreak;
  return (
    <HubCard className="p-0" data-slot="hub-stats">
      <div className="flex items-center gap-4 p-5">
        <ProgressRing
          value={stats.xpIntoLevel}
          max={stats.xpForNextLevel}
          size={64}
          thickness={7}
          tone="sun"
          label={`${formatNumber(stats.xpIntoLevel)} of ${formatNumber(stats.xpForNextLevel)} XP toward level ${stats.level + 1}`}
        >
          <span className="font-display text-xl font-semibold tabular-nums">{stats.level}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight font-semibold">Level {stats.level}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">{formatNumber(remaining)} XP</span> to level {stats.level + 1}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-2 divide-x divide-border/70 border-y border-border/70">
        <div className="px-5 py-3.5">
          <dt className="text-xs font-medium text-muted-foreground">Weekly streak</dt>
          <dd className="mt-1 flex items-center gap-1.5 text-[0.9375rem] font-semibold">
            <Emoji name={streak > 0 ? "fire" : "seedling"} size={20} decorative />
            {streak > 0 ? plural(streak, "week") : "Start this week"}
          </dd>
        </div>
        <div className="px-5 py-3.5">
          <dt className="text-xs font-medium text-muted-foreground">Badges</dt>
          <dd className="mt-1 flex items-center gap-1.5 text-[0.9375rem] font-semibold">
            <Emoji name="sports-medal" size={20} decorative />
            {badges.length} of {totalBadges}
          </dd>
        </div>
      </dl>
      {badges.length > 0 && (
        <ul aria-label="Newest badges" className="flex flex-wrap gap-2 px-5 pt-4">
          {badges.slice(0, 4).map(({ badge }) => (
            <li key={badge.id} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-sun-soft pr-3 pl-1.5 text-xs font-semibold text-sun-ink">
              <Emoji name={badge.emoji} size={20} decorative />
              {badge.name}
            </li>
          ))}
        </ul>
      )}
      {goal?.progress && (
        <div className="space-y-1.5 px-5 pt-4">
          <p className="text-sm">
            <span className="text-muted-foreground">Next badge: </span>
            <span className="font-semibold">{goal.badge.name}</span>
          </p>
          <GoalBar current={goal.progress.current} target={goal.progress.target} label={`Progress toward ${goal.badge.name}`} />
          <p className="text-xs font-medium text-muted-foreground tabular-nums">{progressLabel(goal.progress)}</p>
        </div>
      )}
      <Link
        href="/hub/achievements"
        className="mt-4 flex h-11 items-center justify-center gap-1.5 border-t border-border/70 text-sm font-medium text-muted-foreground outline-none hover:bg-muted/50 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        All badges and activity
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </HubCard>
  );
}
