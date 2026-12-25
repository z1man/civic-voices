import { CircleCheck, Lock } from "lucide-react";
import { CoinPill } from "@/components/shared/coin-pill";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { LevelMedallion, XpProgress } from "@/components/shared/xp-progress";
import { quizCompleteXp, REWARDS, type UserStats } from "@/lib/economy";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { SHOW_COINS } from "@/modules/registry";
import { isModuleBuilt } from "../config";
import {
  formatDelta,
  formatNumber,
  plural,
  progressLabel,
  XP_GUIDE,
  type BadgeGroup,
  type BadgeStatus,
  type DayGroup,
  type LadderStep,
  type XpEvent,
} from "../service";
import { HubCard } from "./hub-section";
import { GoalBar } from "./rail-cards";

/** Level, XP progress, badge count and streak at a glance (private: the viewer's own). */
export function AchievementsSummary({ stats, earned, total }: { stats: UserStats; earned: number; total: number }) {
  return (
    <HubCard className="grid gap-6 bg-linear-to-br from-sun-soft/70 via-card to-card p-5 sm:p-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-10">
      <div className="flex items-center gap-4">
        <LevelMedallion level={stats.level} size="lg" />
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Your level</p>
          <p className="font-display text-2xl leading-tight font-semibold tracking-tight">Level {stats.level}</p>
          <p className="text-sm text-muted-foreground tabular-nums">{formatNumber(stats.xp)} XP earned</p>
        </div>
      </div>
      <div className="min-w-0 space-y-4">
        <XpProgress level={stats.level} xpIntoLevel={stats.xpIntoLevel} xpForNextLevel={stats.xpForNextLevel} />
        <ul className="flex flex-wrap items-center gap-2 text-sm">
          <li className="inline-flex h-8 items-center gap-1.5 rounded-full bg-grape-soft pr-3 pl-1.5 font-semibold text-grape-ink">
            <Emoji name="sports-medal" size={20} decorative />
            {earned} of {total} badges
          </li>
          <li className="inline-flex h-8 items-center gap-1.5 rounded-full bg-coral-soft pr-3 pl-1.5 font-semibold text-coral-ink">
            <Emoji name={stats.weeklyStreak > 0 ? "fire" : "seedling"} size={20} decorative />
            {stats.weeklyStreak > 0 ? `${plural(stats.weeklyStreak, "week")} streak` : "No streak yet"}
          </li>
          {SHOW_COINS && (
            <li>
              <CoinPill amount={stats.coins} />
            </li>
          )}
        </ul>
      </div>
    </HubCard>
  );
}

function BadgeCard({ status }: { status: BadgeStatus }) {
  const { badge, earned, awardedAt, available, progress } = status;
  return (
    <li
      data-earned={earned || undefined}
      className={cn(
        "relative flex gap-4 rounded-xl p-4 ring-1",
        earned ? "bg-card shadow-xs ring-foreground/8" : "bg-card/60 ring-foreground/6 dark:bg-card/40",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "relative grid size-14 shrink-0 place-items-center rounded-2xl",
          earned ? "bg-sun-soft ring-1 ring-sun/60 ring-inset" : "bg-muted",
        )}
      >
        <Emoji name={badge.emoji} size={36} decorative className={earned ? undefined : "opacity-45 grayscale"} />
        {!earned && (
          <Lock className="absolute -right-1 -bottom-1 size-5 rounded-full bg-card p-1 text-muted-foreground ring-1 ring-foreground/10" />
        )}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <h4 className={cn("font-display text-base leading-snug font-semibold", !earned && "text-foreground/85")}>
          {badge.name}
          <span className="sr-only">{earned ? " (earned)" : " (not earned yet)"}</span>
        </h4>
        <p className="text-sm text-muted-foreground">{badge.description}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs">
          {earned && awardedAt ? (
            <span className="inline-flex items-center gap-1 font-semibold text-leaf-ink">
              <CircleCheck aria-hidden className="size-3.5" />
              Earned {formatClub(awardedAt, "MMM d, yyyy")}
            </span>
          ) : !available ? (
            <span className="rounded-full bg-muted px-2 py-0.5 font-semibold text-muted-foreground">Opens soon</span>
          ) : progress ? (
            <span className="flex w-full max-w-56 flex-col gap-1">
              <GoalBar current={progress.current} target={progress.target} label={`Progress toward ${badge.name}`} />
              <span className="font-medium text-muted-foreground tabular-nums">{progressLabel(progress)}</span>
            </span>
          ) : null}
          {SHOW_COINS && badge.coins > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-sun-ink">
              <Emoji name="coin" size={14} decorative />
              {earned ? `+${badge.coins} coins earned` : `+${badge.coins} coins`}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

/** The full badge catalog by category: earned badges in color, locked ones with how to earn them. */
export function BadgeCatalog({ groups }: { groups: BadgeGroup[] }) {
  return (
    <div className="space-y-9">
      {groups.map((group) => (
        <section key={group.category} aria-labelledby={`badges-${group.category}`}>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h3 id={`badges-${group.category}`} className="font-display text-lg font-semibold tracking-tight">
              {group.label}
            </h3>
            <p className="text-sm text-muted-foreground tabular-nums">
              {group.earned} of {group.badges.length}
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {group.badges.map((status) => (
              <BadgeCard key={status.badge.id} status={status} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Levels 1–10 (or further) with the member's position, plus the formula in plain words. */
export function LevelLadder({ steps, xp }: { steps: LadderStep[]; xp: number }) {
  return (
    <div className="space-y-4">
      <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {steps.map((step) => (
          <li
            key={step.level}
            aria-current={step.state === "current" ? "step" : undefined}
            className={cn(
              "relative rounded-xl p-3.5 ring-1",
              step.state === "current" && "bg-sun-soft shadow-xs ring-sun/70",
              step.state === "reached" && "bg-card ring-foreground/8",
              step.state === "upcoming" && "bg-card/50 ring-foreground/6 dark:bg-card/30",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <LevelMedallion level={step.level} size="sm" className={step.state === "upcoming" ? "opacity-75" : undefined} />
              {step.badge && <Emoji name={step.badge.emoji} size={22} label={`${step.badge.name} badge`} />}
            </div>
            <p className="mt-2.5 text-sm font-semibold tabular-nums">{formatNumber(step.xp)} XP</p>
            <p className={cn("text-xs", step.state === "current" ? "font-semibold text-sun-ink" : "text-muted-foreground")}>
              {step.state === "current"
                ? "You are here"
                : step.state === "reached"
                  ? "Reached"
                  : `${formatNumber(step.xp - xp)} XP to go`}
            </p>
          </li>
        ))}
      </ol>
      <p className="max-w-3xl text-sm text-muted-foreground">
        Each level takes a little more XP than the last (level <em>n</em> starts at 50 × <em>n</em> × (<em>n</em> − 1) XP).
        Reaching levels 5, 10, and 20 also earns a badge. Levels are private — only you and the advisor can see yours.
      </p>
    </div>
  );
}

/** Ways to earn XP, with live amounts from REWARDS. */
export function XpGuide() {
  return (
    <HubCard className="p-0">
      <div className="divide-y divide-border/70 xl:grid xl:grid-cols-3 xl:divide-x xl:divide-y-0">
        {XP_GUIDE.map((group) => (
          <div key={group.title} className="py-2">
            <h4 className="px-4 pt-2 pb-1 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase sm:px-5">{group.title}</h4>
            <ul>
              {group.ways.map((way) => {
                const rule = REWARDS[way.reason];
                const available = isModuleBuilt(way.module) || way.module === null;
                const amount =
                  way.reason === "quiz_complete"
                    ? `${quizCompleteXp(0, 1)}–${quizCompleteXp(1, 1)} XP`
                    : way.reason === "volunteer_hours"
                      ? `${rule.xp} XP / hour`
                      : `${rule.xp} XP`;
                return (
                  <li key={way.reason} className="flex items-center gap-3 px-4 py-1.5 sm:px-5">
                    <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-md bg-muted">
                      <Emoji name={way.emoji} size={18} decorative />
                    </span>
                    <span className={cn("min-w-0 flex-1 text-sm", !available && "text-muted-foreground")}>{way.label}</span>
                    {!available && (
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-semibold text-muted-foreground">Soon</span>
                    )}
                    <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">{amount}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <p className="border-t border-border/70 bg-muted/40 px-4 py-3 text-xs text-muted-foreground sm:px-5">
        Daily limits keep things fair, so there&apos;s never a reason to grind.
      </p>
    </HubCard>
  );
}

/** Private XP history grouped by club day. */
export function XpHistory({ groups, truncated }: { groups: DayGroup<XpEvent>[]; truncated: boolean }) {
  if (groups.length === 0) {
    return (
      <EmptyState
        size="sm"
        level={3}
        emoji="chart-increasing"
        tone="teal"
        title="No XP yet"
        description="Your XP will be listed here as you take part, starting with a daily visit to your hub."
      />
    );
  }
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`xp-day-${group.key}`}>
          <h3 id={`xp-day-${group.key}`} className="mb-2.5 font-sans text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {group.label}
          </h3>
          <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
            {group.items.map((event) => {
              const spent = event.xp < 0 || event.coins < 0;
              return (
                <li key={event.key} className="flex items-center gap-3.5 px-4 py-3 sm:px-5">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted">
                    <Emoji name={event.emoji} size={22} decorative />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {event.label}
                      {event.detail && <span className="text-muted-foreground"> · {event.detail}</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">{formatClub(event.createdAt, "h:mm a")}</p>
                  </div>
                  <span className={cn("shrink-0 text-sm font-semibold tabular-nums", spent ? "text-coral-ink" : "text-leaf-ink")}>
                    {formatDelta(event)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {truncated && <p className="text-center text-xs text-muted-foreground">Showing your most recent activity.</p>}
    </div>
  );
}
