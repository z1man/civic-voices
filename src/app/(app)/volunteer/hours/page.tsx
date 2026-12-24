import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { rewardPhrase } from "@/lib/reward-text";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { BadgeProgress } from "@/modules/volunteer/components/badge-progress";
import { LogEntry } from "@/modules/volunteer/components/log-entry";
import { LogHoursForm } from "@/modules/volunteer/components/log-form";
import { LogHighlight } from "@/modules/volunteer/components/log-highlight";
import { LOG_STATUSES, type LogStatus } from "@/modules/volunteer/constants";
import { getVolunteerSummary, listMyLogs, listOpportunityOptions, logDateBounds, type LogView } from "@/modules/volunteer/queries";
import { formatDay, formatHours, hoursLabel, isOpportunityId } from "@/modules/volunteer/service";

export const metadata: Metadata = { title: "My service hours" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VIEWS: { status: LogStatus | null; label: string }[] = [
  { status: null, label: "All" },
  { status: "pending", label: "Waiting" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Not approved" },
];

const EMPTY: Record<LogStatus | "all", { title: string; description: string; emoji: string }> = {
  all: { title: "No hours logged yet", description: "After you volunteer, log your time here. The club advisor reviews it, and approved hours earn XP.", emoji: "seedling" },
  pending: { title: "Nothing waiting for review", description: "New entries wait here until the club advisor reviews them.", emoji: "hourglass" },
  approved: { title: "No approved hours yet", description: "Approved entries show up here and on your printable service record.", emoji: "check-mark" },
  rejected: { title: "Nothing sent back", description: "If the advisor can't approve an entry, it shows up here with a note.", emoji: "thumbs-up" },
};

function plural(count: number, word: string, many = `${word}s`) {
  return `${count} ${count === 1 ? word : many}`;
}

function ReviewedBanner({ log }: { log: LogView }) {
  if (log.status === "approved") {
    return (
      <div role="status" className="mb-8 flex flex-col gap-4 rounded-2xl bg-leaf-soft p-5 ring-1 ring-leaf/40 sm:flex-row sm:items-center sm:p-6">
        <Emoji name="party-popper" size={52} decorative className="animate-pop shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl leading-snug font-semibold">
            Approved: {hoursLabel(log.hours)} with {log.organization}!
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {log.reward.xp > 0 ? `You earned ${rewardPhrase(log.reward)}. ` : ""}It&apos;s on your service record now. Thank you
            for helping out!
          </p>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link href="/volunteer/summary">
            <Printer aria-hidden data-icon="inline-start" />
            See my record
          </Link>
        </Button>
      </div>
    );
  }
  if (log.status === "rejected") {
    return (
      <div role="status" className="mb-8 flex gap-4 rounded-2xl bg-coral-soft/80 p-5 ring-1 ring-coral/35 sm:p-6">
        <Emoji name="memo" size={44} decorative className="shrink-0" />
        <div className="min-w-0">
          <p className="font-display text-xl leading-snug font-semibold">
            Your {formatDay(log.servedOn, "MMM d")} entry needs another look
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Read the advisor&apos;s note on the entry below, then log it again with the changes.</p>
        </div>
      </div>
    );
  }
  return null;
}

export default async function HoursPage({ searchParams }: PageProps<"/volunteer/hours">) {
  const user = await requireUser();
  const query = await searchParams;

  if (!can(user, "rewards.earn")) {
    return (
      <>
        <PageHeader title="My service hours" emoji="handshake" tone="leaf" breadcrumb={[{ label: "Volunteer", href: "/volunteer" }, { label: "My hours" }]} />
        <EmptyState
          emoji="handshake"
          tone="leaf"
          title="Service hours are for club members"
          description="Guest accounts can browse the verified opportunities, but only club members log hours for the advisor to approve."
          action={
            <Button asChild size="lg">
              <Link href="/volunteer">
                <ArrowLeft aria-hidden data-icon="inline-start" />
                Browse opportunities
              </Link>
            </Button>
          }
        />
      </>
    );
  }

  const status = LOG_STATUSES.find((value) => value === query.status) ?? null;
  const highlightId = typeof query.log === "string" && UUID.test(query.log) ? query.log : null;
  const defaultOpportunityId = typeof query.opportunity === "string" && isOpportunityId(query.opportunity) ? query.opportunity : null;
  const [logs, summary, options] = await Promise.all([listMyLogs(user), getVolunteerSummary(user.id), listOpportunityOptions()]);
  const { today, earliest } = logDateBounds();
  const counts: Record<LogStatus | "all", number> = {
    all: logs.length,
    pending: logs.filter((log) => log.status === "pending").length,
    approved: logs.filter((log) => log.status === "approved").length,
    rejected: logs.filter((log) => log.status === "rejected").length,
  };
  const shown = status ? logs.filter((log) => log.status === status) : logs;
  const highlighted = highlightId ? (logs.find((log) => log.id === highlightId) ?? null) : null;
  const empty = EMPTY[status ?? "all"];

  return (
    <>
      <PageHeader
        title="My service hours"
        description="Log the time you spend helping. The club advisor reviews each entry; approved hours earn XP and go on your printable service record."
        emoji="handshake"
        tone="leaf"
        breadcrumb={[{ label: "Volunteer", href: "/volunteer" }, { label: "My hours" }]}
        actions={
          <Button asChild variant="outline">
            <Link href="/volunteer/summary">
              <Printer aria-hidden data-icon="inline-start" />
              Service record
            </Link>
          </Button>
        }
      />

      {highlighted && <ReviewedBanner log={highlighted} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Approved hours"
          value={formatHours(summary.approvedHours)}
          emoji="check-mark"
          tone="leaf"
          hint={summary.approvedCount ? `${plural(summary.approvedCount, "entry", "entries")} · ${plural(summary.organizations, "organization")}` : "Your first approval is coming"}
        />
        <StatCard
          label="Waiting for review"
          value={formatHours(summary.pendingHours)}
          emoji="hourglass"
          tone="sun"
          hint={summary.pendingCount ? plural(summary.pendingCount, "entry", "entries") : "Nothing waiting"}
        />
        <BadgeProgress summary={summary} className="sm:col-span-2 lg:col-span-1" />
      </div>

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:gap-10">
        <Section id="log-hours" title="Log new hours" description="One entry per day of service. You can edit it until it's reviewed.">
          <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
            <LogHoursForm options={options} today={today} earliest={earliest} defaultOpportunityId={defaultOpportunityId} />
          </div>
        </Section>

        <Section id="entries" title="Your entries" description="Only you and the club advisor can see these.">
          <FilterChips
            label="Filter entries"
            className="mb-4"
            chips={VIEWS.map((view) => ({
              label: view.label,
              href: view.status ? `/volunteer/hours?status=${view.status}` : "/volunteer/hours",
              active: status === view.status,
              count: counts[view.status ?? "all"],
              attention: view.status === "rejected",
            }))}
          />
          <p aria-live="polite" className="sr-only">
            {plural(shown.length, "entry", "entries")}
          </p>
          {shown.length ? (
            <ol className="grid gap-3">
              {shown.map((log) => (
                <LogEntry key={log.id} log={log} highlighted={log.id === highlighted?.id} options={options} today={today} earliest={earliest} />
              ))}
            </ol>
          ) : (
            <EmptyState
              size="sm"
              emoji={empty.emoji}
              tone="leaf"
              level={3}
              title={empty.title}
              description={empty.description}
              action={
                status ? (
                  <Button asChild variant="outline">
                    <Link href="/volunteer/hours" scroll={false}>Show all entries</Link>
                  </Button>
                ) : (
                  <Button asChild variant="outline">
                    <Link href="/volunteer">Browse opportunities</Link>
                  </Button>
                )
              }
            />
          )}
        </Section>
      </div>

      {highlighted && <LogHighlight targetId={`log-${highlighted.id}`} celebrateIt={highlighted.status === "approved"} />}
    </>
  );
}
