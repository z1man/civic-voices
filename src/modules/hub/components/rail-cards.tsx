import Link from "next/link";
import { Lock, Pencil, UserRound } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { RelativeTime } from "@/components/shared/relative-time";
import { RoleBadge } from "@/components/shared/role-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { DEFAULT_AVATAR, type SessionUser } from "@/lib/auth/types";
import type { EarnedBadge } from "@/lib/badges";
import { gradeLabel, progressLabel, type BadgeStatus } from "../service";
import { HubCard } from "./hub-section";

/** "You" card on the dashboard rail: how classmates see you, with shortcuts to profile + settings. */
export function ProfileSummaryCard({ user }: { user: SessionUser }) {
  const grade = gradeLabel(user.grade, user.role);
  const isDefaultAvatar = user.avatar.emoji === DEFAULT_AVATAR.emoji && user.avatar.color === DEFAULT_AVATAR.color;
  return (
    <HubCard className="p-0">
      <div className="flex items-center gap-4 p-5">
        <UserAvatar avatar={user.avatar} size="xl" role={user.role} />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-display text-lg leading-tight font-semibold">{user.displayName}</p>
          <p className="truncate text-sm text-muted-foreground">@{user.username}</p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
            <RoleBadge role={user.role} />
            {grade && <span className="text-xs font-medium text-muted-foreground">{grade}</span>}
          </div>
        </div>
      </div>
      {isDefaultAvatar && (
        <p className="mx-5 mb-4 rounded-lg bg-teal-soft px-3 py-2 text-sm text-teal-ink">
          Make it yours — pick an animal and a color for your avatar.
        </p>
      )}
      <div className="grid grid-cols-2 border-t border-border/70">
        <Link
          href={`/u/${encodeURIComponent(user.username)}`}
          className="flex h-11 items-center justify-center gap-2 text-sm font-medium text-muted-foreground outline-none hover:bg-muted/60 hover:text-foreground focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          <UserRound aria-hidden className="size-4" />
          My profile
        </Link>
        <Link
          href={isDefaultAvatar ? "/hub/settings#avatar" : "/hub/settings"}
          className="flex h-11 items-center justify-center gap-2 border-l border-border/70 text-sm font-medium text-muted-foreground outline-none hover:bg-muted/60 hover:text-foreground focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          <Pencil aria-hidden className="size-4" />
          {isDefaultAvatar ? "Pick avatar" : "Edit profile"}
        </Link>
      </div>
    </HubCard>
  );
}

/** A small progress bar for level/streak badge goals. */
export function GoalBar({ current, target, label }: { current: number; target: number; label: string }) {
  const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={target}
      aria-valuenow={current}
      className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/8"
    >
      <div className="h-full rounded-full bg-linear-to-r from-sun to-coral" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Newest earned badges and the closest badge to earn next. */
export function RecentBadges({ badges, goal }: { badges: EarnedBadge[]; goal: BadgeStatus | null }) {
  const recent = badges.slice(0, 3);
  return (
    <HubCard className="p-0">
      {recent.length > 0 ? (
        <ul className="divide-y divide-border/70">
          {recent.map(({ badge, awardedAt }) => (
            <li key={badge.id} className="flex items-center gap-3.5 px-5 py-3.5">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-sun-soft">
                <Emoji name={badge.emoji} size={30} decorative />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.9375rem] font-semibold">{badge.name}</p>
                <p className="text-xs text-muted-foreground">
                  Earned <RelativeTime date={awardedAt} />
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          size="sm"
          variant="plain"
          level={3}
          emoji="sports-medal"
          tone="sun"
          title="Your first badge is waiting"
          description="Badges celebrate milestones across the club — keep exploring to earn one."
        />
      )}
      {goal?.progress && (
        <div className="space-y-2.5 border-t border-border/70 bg-muted/40 px-5 py-4">
          <p className="text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Next up</p>
          <div className="flex items-center gap-3.5">
            <span aria-hidden className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-card ring-1 ring-foreground/8">
              <Emoji name={goal.badge.emoji} size={28} decorative className="opacity-60 grayscale" />
              <Lock className="absolute -right-1 -bottom-1 size-4 rounded-full bg-card p-0.5 text-muted-foreground ring-1 ring-foreground/10" />
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-sm">
                <span className="font-semibold">{goal.badge.name}</span>
                <span className="text-muted-foreground"> — {goal.badge.description}</span>
              </p>
              <GoalBar current={goal.progress.current} target={goal.progress.target} label={`Progress toward ${goal.badge.name}`} />
              <p className="text-xs font-medium text-muted-foreground tabular-nums">{progressLabel(goal.progress)}</p>
            </div>
          </div>
        </div>
      )}
    </HubCard>
  );
}

/** Shown instead of the progress row for guests (they don't earn XP, coins, or badges). */
export function GuestNote({ showLink = true }: { showLink?: boolean }) {
  return (
    <HubCard className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-sky-soft">
        <Emoji name="compass" size={36} decorative />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-display text-lg font-semibold">You&apos;re exploring as a guest</p>
        <p className="text-sm text-muted-foreground">
          Read, learn, and play as much as you like. XP, coins, and badges are saved for student members.
        </p>
      </div>
      {showLink && (
        <Button asChild variant="outline" className="shrink-0">
          <Link href="/hub/achievements">How rewards work</Link>
        </Button>
      )}
    </HubCard>
  );
}
