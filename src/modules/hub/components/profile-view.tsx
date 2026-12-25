import Link from "next/link";
import { ArrowRight, Eye, Lock } from "lucide-react";
import { CoinPill } from "@/components/shared/coin-pill";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { RelativeTime } from "@/components/shared/relative-time";
import { XpProgress } from "@/components/shared/xp-progress";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import type { EarnedBadge } from "@/lib/badges";
import type { UserStats } from "@/lib/economy";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { SHOW_COINS } from "@/modules/registry";
import { formatDelta, plural, type XpEvent } from "../service";
import { HubCard } from "./hub-section";

/** Earned badges on a profile (public to signed-in members). */
export function ProfileBadges({ badges, isSelf, name }: { badges: EarnedBadge[]; isSelf: boolean; name: string }) {
  if (badges.length === 0) {
    return (
      <EmptyState
        size="sm"
        level={3}
        emoji="sports-medal"
        tone="sun"
        title={isSelf ? "No badges yet" : `${name} hasn't earned a badge yet`}
        description={
          isSelf ? "Badges celebrate milestones across the club — your first one is closer than you think." : "Badges show up here as they're earned."
        }
        action={
          isSelf ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/hub/achievements">See how to earn them</Link>
            </Button>
          ) : undefined
        }
      />
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {badges.map(({ badge, awardedAt }) => (
        <li key={badge.id} className="flex flex-col items-center gap-2 rounded-xl bg-card px-3 py-4 text-center shadow-xs ring-1 ring-foreground/8">
          <span aria-hidden className="grid size-16 place-items-center rounded-full bg-sun-soft ring-1 ring-sun/60 ring-inset">
            <Emoji name={badge.emoji} size={40} decorative />
          </span>
          <span className="font-display text-[0.9375rem] leading-tight font-semibold">{badge.name}</span>
          <span className="text-xs text-muted-foreground">{formatClub(awardedAt, "MMM d, yyyy")}</span>
        </li>
      ))}
    </ul>
  );
}

/** Shown to members on their own profile: what classmates can and can't see. */
export function SelfViewNote() {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-teal-soft px-4 py-3.5 text-sm text-teal-ink">
      <Eye aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="font-semibold">This is how members see your profile:</span> your avatar, display name, @username, role,
        grade, and badges. Only you and {CLUB.advisor.name} can see your level and XP, and only you can see your history.
      </p>
    </div>
  );
}

/** Level, XP, coins and streak for the member themselves and admins; recent XP only for the member. */
export function PrivateProgress({
  stats,
  recentXp,
  isSelf,
}: {
  stats: UserStats;
  recentXp: XpEvent[] | null;
  isSelf: boolean;
}) {
  return (
    <HubCard className="p-0">
      <div className="flex items-center gap-2 border-b border-border/70 bg-muted/40 px-5 py-2.5 text-xs font-semibold text-muted-foreground">
        <Lock aria-hidden className="size-3.5" />
        {isSelf ? `Only you and ${CLUB.advisor.name} can see this` : "Advisor view — private to this member and admins"}
      </div>
      <div className={cn("grid gap-6 p-5 sm:p-6", recentXp && "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
        <div className="space-y-4">
          <XpProgress level={stats.level} xpIntoLevel={stats.xpIntoLevel} xpForNextLevel={stats.xpForNextLevel} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {SHOW_COINS && <CoinPill amount={stats.coins} />}
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-coral-soft pr-3 pl-1.5 font-semibold text-coral-ink">
              <Emoji name={stats.weeklyStreak > 0 ? "fire" : "seedling"} size={20} decorative />
              {stats.weeklyStreak > 0 ? `${plural(stats.weeklyStreak, "week")} streak` : "No streak yet"}
            </span>
          </div>
        </div>
        {recentXp && (
          <div className="min-w-0">
            <p className="mb-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Recent XP <span className="font-normal tracking-normal normal-case">(only for you)</span>
            </p>
            {recentXp.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing yet.</p>
            ) : (
              <ul className="space-y-2">
                {recentXp.map((event) => (
                  <li key={event.key} className="flex items-center gap-2.5 text-sm">
                    <Emoji name={event.emoji} size={20} decorative />
                    <span className="min-w-0 flex-1 truncate">
                      {event.label}
                      {event.detail && <span className="text-muted-foreground"> · {event.detail}</span>}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-xs font-semibold tabular-nums",
                        event.xp < 0 || event.coins < 0 ? "text-coral-ink" : "text-leaf-ink",
                      )}
                    >
                      {formatDelta(event)}
                    </span>
                    <RelativeTime date={event.createdAt} className="hidden shrink-0 text-xs text-muted-foreground sm:inline" />
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="link" size="sm" className="mt-2 h-auto px-0">
              <Link href="/hub/achievements#xp-history">
                Full XP history
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        )}
      </div>
    </HubCard>
  );
}

/** Admin-only note when viewing a paused account. */
export function PausedNote() {
  return (
    <div role="note" className="flex items-start gap-3 rounded-xl bg-coral-soft px-4 py-3.5 text-sm text-coral-ink">
      <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="font-semibold">This account is paused.</span> Other members can&apos;t see this profile until it&apos;s
        unpaused in the admin console.
      </p>
    </div>
  );
}
