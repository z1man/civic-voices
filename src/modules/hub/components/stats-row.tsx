import Link from "next/link";
import { Emoji } from "@/components/shared/emoji";
import { ProgressRing } from "@/components/shared/progress-ring";
import { StatCard } from "@/components/shared/stat-card";
import type { UserStats } from "@/lib/economy";
import { cn } from "@/lib/utils";
import { isModuleBuilt } from "../config";
import { formatNumber } from "../service";

/** Level ring + XP, laid out like a StatCard. Links to achievements (the level ladder). */
export function LevelCard({ stats, className }: { stats: UserStats; className?: string }) {
  const remaining = Math.max(0, stats.xpForNextLevel - stats.xpIntoLevel);
  return (
    <Link
      href="/hub/achievements"
      data-slot="stat-card"
      className={cn(
        "relative block overflow-hidden rounded-xl bg-card p-5 text-card-foreground shadow-xs ring-1 ring-foreground/8",
        "transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        className,
      )}
    >
      <span aria-hidden className="pointer-events-none absolute -top-10 -right-10 size-28 rounded-full bg-sun-soft opacity-70" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Level</p>
          <p className="font-display text-3xl leading-tight font-semibold tracking-tight text-foreground tabular-nums">{stats.level}</p>
        </div>
        <ProgressRing
          value={stats.xpIntoLevel}
          max={stats.xpForNextLevel}
          size={52}
          thickness={6}
          tone="sun"
          label={`${formatNumber(stats.xpIntoLevel)} of ${formatNumber(stats.xpForNextLevel)} XP toward level ${stats.level + 1}`}
        >
          <Emoji name="glowing-star" size={22} decorative />
        </ProgressRing>
      </div>
      <p className="relative mt-1.5 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground tabular-nums">{formatNumber(remaining)} XP</span> to Level {stats.level + 1}
      </p>
    </Link>
  );
}

/**
 * The dashboard's private progress row: level ring, coins, weekly streak, badges. Only rendered for
 * the member themselves (never on other people's profiles).
 */
export function StatsRow({ stats, badgeCount, totalBadges }: { stats: UserStats; badgeCount: number; totalBadges: number }) {
  const streak = stats.weeklyStreak;
  const shopsOpen = isModuleBuilt("farm") || isModuleBuilt("kitchen");
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" data-slot="hub-stats">
      <LevelCard stats={stats} className="col-span-2 lg:col-span-1" />
      <StatCard
        label="Coins"
        value={formatNumber(stats.coins)}
        emoji="coin"
        tone="sun"
        hint={shopsOpen ? "Spend them in the farm & kitchen" : "Save them for the farm & kitchen"}
      />
      <StatCard
        label="Streak"
        value={formatNumber(streak)}
        emoji={streak > 0 ? "fire" : "seedling"}
        tone="coral"
        hint={streak > 0 ? `${streak === 1 ? "week" : "weeks"} in a row — a quiet week is OK` : "Do one thing this week to start one"}
      />
      <StatCard
        label="Badges"
        value={formatNumber(badgeCount)}
        emoji="sports-medal"
        tone="grape"
        hint={`of ${totalBadges} earned · see them all`}
        href="/hub/achievements"
        className="col-span-2 lg:col-span-1"
      />
    </div>
  );
}
