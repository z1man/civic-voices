import { Emoji } from "@/components/shared/emoji";
import { ProgressRing } from "@/components/shared/progress-ring";
import { BADGE_MAP } from "@/lib/badges/catalog";
import { cn } from "@/lib/utils";
import type { VolunteerSummary } from "../queries";
import { formatHours, hoursLabel } from "../service";

/** Progress toward the next hours badge ("Helping Hand" at 5, "Community Champion" at 20). */
export function BadgeProgress({ summary, className }: { summary: VolunteerSummary; className?: string }) {
  const next = summary.nextBadge;
  const frame = cn("relative flex items-center gap-4 overflow-hidden rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8", className);
  if (!next) {
    return (
      <div className={frame}>
        <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-berry-soft">
          <Emoji name={BADGE_MAP["volunteer-20"].emoji} size={36} decorative />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Service badges</p>
          <p className="mt-0.5 font-display text-lg leading-snug font-semibold">Both earned — Community Champion!</p>
          <p className="text-sm text-muted-foreground">Every new hour still grows the club total.</p>
        </div>
      </div>
    );
  }
  const badge = BADGE_MAP[next.badgeId];
  return (
    <div className={frame}>
      <ProgressRing value={Math.min(summary.approvedHours, next.hours)} max={next.hours} size={64} thickness={6} tone="leaf" label={`${formatHours(summary.approvedHours)} of ${next.hours} hours toward ${badge.name}`}>
        <Emoji name={badge.emoji} size={28} decorative />
      </ProgressRing>
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Next badge</p>
        <p className="mt-0.5 font-display text-lg leading-snug font-semibold">{badge.name}</p>
        <p className="text-sm text-muted-foreground">
          {hoursLabel(next.remaining)} more to earn it
        </p>
      </div>
    </div>
  );
}
