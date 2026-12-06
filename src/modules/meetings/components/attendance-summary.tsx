import { LockKeyhole } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { ProgressRing } from "@/components/shared/progress-ring";
import { clubDateTime, formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { PERFECT_MONTH_MIN_MEETINGS } from "../constants";
import type { AttendanceSummary } from "../queries";

/**
 * Private attendance totals (the member themselves, or the advisor on a profile). Never rendered for other
 * members. `compact` drops the explainer lines for tight spots.
 */
export function AttendanceSummaryCard({ summary, compact = false, className }: { summary: AttendanceSummary; compact?: boolean; className?: string }) {
  const { attended, held, thisMonth } = summary;
  const monthPerfect = thisMonth.held >= PERFECT_MONTH_MIN_MEETINGS && thisMonth.attended >= thisMonth.held;
  if (held === 0 && attended === 0) {
    return (
      <div className={cn("flex items-start gap-4 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8", className)}>
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-coral-soft">
          <Emoji name="seedling" size={34} decorative />
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-display text-lg font-semibold">Your first check-in is coming up</p>
          <p className="text-sm text-muted-foreground">
            Your check-ins add up here after each meeting. Attend every meeting in a month to earn the Perfect Attendance badge.
          </p>
          <p className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
            <LockKeyhole aria-hidden className="size-3.5" />
            Only you and the club team can see your attendance.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className={cn("relative overflow-hidden rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8", className)}>
      <div className="flex items-center gap-4">
        <ProgressRing value={attended} max={Math.max(held, 1)} size={76} thickness={7} tone="coral" label="Meetings attended so far">
          <span className="font-display text-lg leading-none">
            {attended}
            <span className="text-xs font-medium text-muted-foreground">/{held}</span>
          </span>
        </ProgressRing>
        <div className="min-w-0 space-y-0.5">
          <p className="font-display text-2xl leading-tight font-semibold tabular-nums">
            {attended} of {held}
          </p>
          <p className="text-sm text-muted-foreground">{held === 1 ? "meeting attended so far" : "meetings attended so far"}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg bg-muted/60 px-3 py-2">
          <dt className="text-xs text-muted-foreground">In {thisMonth.label.split(" ")[0]}</dt>
          <dd className="font-semibold tabular-nums">
            {thisMonth.attended} of {thisMonth.held}
          </dd>
        </div>
        <div className="rounded-lg bg-muted/60 px-3 py-2">
          <dt className="text-xs text-muted-foreground">Last check-in</dt>
          <dd className="truncate font-semibold">
            {summary.lastAttended ? formatClub(clubDateTime(summary.lastAttended.date, "12:00"), "MMM d") : "Not yet"}
          </dd>
        </div>
      </dl>
      {!compact && (
        <>
          <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
            <Emoji name="star" size={20} decorative className="mt-px" />
            {monthPerfect
              ? "Every meeting this month so far — keep it going for Perfect Attendance!"
              : "Attend every meeting in a month to earn the Perfect Attendance badge."}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <LockKeyhole aria-hidden className="size-3.5" />
            Only you and the club team can see your attendance.
          </p>
        </>
      )}
    </div>
  );
}
