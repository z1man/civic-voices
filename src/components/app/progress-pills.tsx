"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CoinPill } from "@/components/shared/coin-pill";
import { Emoji } from "@/components/shared/emoji";
import { LevelMedallion, XpProgress } from "@/components/shared/xp-progress";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { SHOW_COINS } from "@/modules/registry";

export type ShellStats = {
  xp: number;
  coins: number;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  weeklyStreak: number;
};

const nf = new Intl.NumberFormat("en-US");

/** Level + XP pill (opens a details popover) and, once coins are in use, the balance — topbar only. */
export function ProgressPills({ stats, className }: { stats: ShellStats; className?: string }) {
  const pct = stats.xpForNextLevel > 0 ? Math.min(100, (stats.xpIntoLevel / stats.xpForNextLevel) * 100) : 0;
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="group flex h-8 items-center gap-2 rounded-full bg-card pr-1 pl-0.5 text-xs font-semibold shadow-xs ring-1 ring-foreground/8 transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:pr-3"
          >
            <LevelMedallion level={stats.level} size="sm" />
            <span aria-hidden className="hidden w-16 sm:block">
              <span className="block h-1.5 overflow-hidden rounded-full bg-foreground/8">
                <span className="block h-full rounded-full bg-linear-to-r from-sun to-coral" style={{ width: `${pct}%` }} />
              </span>
            </span>
            <span aria-hidden className="hidden text-muted-foreground tabular-nums lg:inline">
              {nf.format(stats.xpIntoLevel)}/{nf.format(stats.xpForNextLevel)} XP
            </span>
            <span className="sr-only">
              Level {stats.level}, {nf.format(stats.xpIntoLevel)} of {nf.format(stats.xpForNextLevel)} XP. Show progress
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={8} className="w-80 gap-4 p-4">
          <div className="flex items-center gap-3">
            <LevelMedallion level={stats.level} size="lg" />
            <div>
              <p className="font-display text-lg leading-tight font-semibold">Level {stats.level}</p>
              <p className="text-sm text-muted-foreground">{nf.format(stats.xp)} XP earned so far</p>
            </div>
          </div>
          <XpProgress level={stats.level} xpIntoLevel={stats.xpIntoLevel} xpForNextLevel={stats.xpForNextLevel} showLabels={false} />
          <p className="-mt-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">
              {nf.format(Math.max(0, stats.xpForNextLevel - stats.xpIntoLevel))} XP
            </span>{" "}
            to Level {stats.level + 1}. Learn, practice, and help others to earn more.
          </p>
          <div className={cn("grid gap-2", SHOW_COINS && "grid-cols-2")}>
            {SHOW_COINS && (
              <div className="rounded-lg bg-muted/70 px-3 py-2.5">
                <p className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">Coins</p>
                <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-semibold tabular-nums">
                  <Emoji name="coin" size={20} decorative />
                  {nf.format(stats.coins)}
                </p>
              </div>
            )}
            <div className="rounded-lg bg-muted/70 px-3 py-2.5">
              <p className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">Weekly streak</p>
              <p className="mt-1 flex items-center gap-1.5 font-display text-lg font-semibold tabular-nums">
                <Emoji name={stats.weeklyStreak > 0 ? "fire" : "seedling"} size={20} decorative />
                {stats.weeklyStreak > 0 ? `${stats.weeklyStreak} wk` : "Start one!"}
              </p>
            </div>
          </div>
          <Button asChild variant="secondary" size="sm" className="w-full">
            <Link href="/hub/achievements">
              Badges & achievements
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        </PopoverContent>
      </Popover>
      {SHOW_COINS && <CoinPill amount={stats.coins} size="sm" className="h-8 pr-2.5 pl-1 [&_img]:size-[22px]" />}
    </div>
  );
}
