import Link from "next/link";
import { Pencil, UserRound } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { RoleBadge } from "@/components/shared/role-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { DEFAULT_AVATAR, type SessionUser } from "@/lib/auth/types";
import { gradeLabel } from "../service";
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

/** Shown instead of the progress row for guests (they don't earn XP or badges). */
export function GuestNote({ showLink = true }: { showLink?: boolean }) {
  return (
    <HubCard className="grid gap-4">
      <div className="flex items-start gap-4">
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-sky-soft">
          <Emoji name="compass" size={36} decorative />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-display text-lg font-semibold">You&apos;re exploring as a guest</p>
          <p className="text-sm text-muted-foreground">
            Read and learn as much as you like. XP and badges are saved for student members.
          </p>
        </div>
      </div>
      {showLink && (
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/hub/achievements">How rewards work</Link>
        </Button>
      )}
    </HubCard>
  );
}
