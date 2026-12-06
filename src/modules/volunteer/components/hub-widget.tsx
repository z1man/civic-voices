import "server-only";
import Link from "next/link";
import { Clock3, Plus } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { BADGE_MAP } from "@/lib/badges/catalog";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import type { HubWidgetProps } from "@/modules/hub/widgets";
import { getClubImpact, getVolunteerSummary } from "../queries";
import { formatHours, hoursLabel } from "../service";

/**
 * Hub dashboard widget (rail): the member's own approved hours, what's waiting for review and the
 * next hours badge — or an invitation with the club-wide total before their first entry.
 * Private: only ever shows the signed-in member's own numbers. Guests (no rewards) see nothing.
 */
export async function VolunteerHubWidget({ user }: HubWidgetProps) {
  if (!can(user, "rewards.earn")) return null;
  const summary = await getVolunteerSummary(user.id);
  const hasLogs = summary.approvedCount + summary.pendingCount + summary.rejectedCount > 0;

  if (!hasLogs) {
    const impact = await getClubImpact();
    return (
      <HubSection id="volunteer-hours" eyebrow="Serve" emoji="handshake" tone="leaf" title="Your service hours" href="/volunteer" linkLabel="Opportunities">
        <HubCard className="flex items-start gap-4">
          <Emoji name="seedling" size={44} decorative className="shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-lg leading-snug font-semibold">Find a way to help</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {impact.hours > 0
                ? `Members have served ${hoursLabel(impact.hours)} together. Pick a verified opportunity, then log your hours here.`
                : "Pick a verified opportunity in Bellevue, then log your hours for the club advisor to approve."}
            </p>
            <Button asChild size="sm" variant="outline" className="mt-3">
              <Link href="/volunteer/hours#log-hours">
                <Plus aria-hidden data-icon="inline-start" />
                Log hours
              </Link>
            </Button>
          </div>
        </HubCard>
      </HubSection>
    );
  }

  const next = summary.nextBadge;
  const nextBadge = next ? BADGE_MAP[next.badgeId] : null;
  return (
    <HubSection id="volunteer-hours" eyebrow="Serve" emoji="handshake" tone="leaf" title="Your service hours" href="/volunteer/hours" linkLabel="My log">
      <HubCard>
        <div className="flex items-end justify-between gap-3">
          <p>
            <span className="font-display text-4xl leading-none font-semibold tabular-nums">{formatHours(summary.approvedHours)}</span>
            <span className="ml-1.5 text-sm text-muted-foreground">approved {summary.approvedHours === 1 ? "hour" : "hours"}</span>
          </p>
          <Emoji name="handshake" size={40} decorative />
        </div>
        {summary.pendingCount > 0 && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sun-soft px-2.5 py-1 text-xs font-semibold text-sun-ink ring-1 ring-sun/50">
            <Clock3 aria-hidden className="size-3.5" />
            {summary.pendingCount} {summary.pendingCount === 1 ? "entry" : "entries"} waiting for review
          </p>
        )}
        {next && nextBadge && (
          <div className="mt-4">
            <div className="flex justify-between gap-3 text-xs text-muted-foreground">
              <span>
                Next badge: <span className="font-semibold text-foreground">{nextBadge.name}</span>
              </span>
              <span className="tabular-nums">{formatHours(next.remaining)} h to go</span>
            </div>
            <div
              role="progressbar"
              aria-label={`Progress toward ${nextBadge.name}`}
              aria-valuemin={0}
              aria-valuemax={next.hours}
              aria-valuenow={Math.min(summary.approvedHours, next.hours)}
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
            >
              <div className="h-full rounded-full bg-leaf" style={{ width: `${Math.round(next.progress * 100)}%` }} />
            </div>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/volunteer/hours#log-hours">
              <Plus aria-hidden data-icon="inline-start" />
              Log hours
            </Link>
          </Button>
          {summary.approvedCount > 0 && (
            <Button asChild size="sm" variant="ghost">
              <Link href="/volunteer/summary">Service record</Link>
            </Button>
          )}
        </div>
      </HubCard>
    </HubSection>
  );
}
