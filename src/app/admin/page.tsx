import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Flag, Hourglass, Megaphone, ShieldCheck, Ticket, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { clubNow } from "@/lib/time";
import { AuditItem } from "@/modules/admin/components/audit/audit-list";
import { AttentionCard, attentionItems, feedbackAttentionItems } from "@/modules/admin/components/overview/attention";
import { NextMeetingCard } from "@/modules/admin/components/overview/next-meeting";
import { MemberSearch, QuickActions, RoleBreakdown, type QuickAction } from "@/modules/admin/components/overview/overview-widgets";
import { getAdminOverview, recentAuditEntries } from "@/modules/admin/queries";
import { greetingFor, plural } from "@/modules/admin/service";
import { countReviewPosts } from "@/modules/blog/queries";
import { getFeedbackAttention } from "@/modules/feedback/queries";
import { getVolunteerAttention } from "@/modules/volunteer/queries";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminOverviewPage() {
  const viewer = await requireUser();
  const isAdvisor = can(viewer, "users.manage");
  const [overview, recent, feedback, blog, volunteer] = await Promise.all([
    getAdminOverview(viewer),
    can(viewer, "audit.view") ? recentAuditEntries(viewer, 6) : Promise.resolve(null),
    getFeedbackAttention(viewer),
    countReviewPosts(viewer),
    getVolunteerAttention(viewer),
  ]);
  const now = new Date();
  const items = [...feedbackAttentionItems(feedback), ...attentionItems(overview, { blog, volunteer })];
  const { moderation, members, activeInvites } = overview;

  const actions: QuickAction[] = isAdvisor
    ? [
        { href: "/admin/invites#create", title: "Create an invite", description: "A code + printable QR card for a new member.", icon: Ticket, tone: "sun" },
        { href: "/admin/users?consent=pending", title: "Confirm parent consent", description: "Let under-13 members start posting.", icon: Hourglass, tone: "grape" },
        { href: "/admin/moderation", title: "Review posts", description: "Approve or hide what's waiting.", icon: ShieldCheck, tone: "teal" },
        { href: "/admin/settings#announcement", title: "Post an announcement", description: "A banner on every members page.", icon: Megaphone, tone: "sky" },
      ]
    : [
        { href: "/admin/moderation", title: "Review posts", description: "Approve or hide what's waiting.", icon: ShieldCheck, tone: "teal" },
        { href: "/admin/reports", title: "Check reports", description: "Confidential reports from members.", icon: Flag, tone: "coral" },
      ];

  return (
    <>
      <PageHeader
        eyebrow="Admin console"
        title={`${greetingFor(clubNow().getHours())}, ${viewer.displayName}`}
        description={
          isAdvisor ? "Here's what needs you today, and everything else at a glance." : "Thanks for helping keep Civic Voices kind and safe."
        }
        emoji="bar-chart"
        tone="ink"
        actions={
          isAdvisor ? (
            <Button asChild>
              <Link href="/admin/invites#create">
                <Ticket aria-hidden data-icon="inline-start" />
                Create an invite
              </Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href="/admin/moderation">
                <ShieldCheck aria-hidden data-icon="inline-start" />
                Review posts
              </Link>
            </Button>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <AttentionCard items={items} className="lg:col-span-2" />
        <NextMeetingCard now={now} showManageLink={can(viewer, "meetings.manage")} />
      </div>

      <Section id="glance" className="mt-12" title="At a glance">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {members && (
            <StatCard
              label="Members"
              value={members.total}
              icon={Users}
              tone="grape"
              href="/admin/users"
              hint={members.newThisWeek > 0 ? `+${members.newThisWeek} this week` : "No new members this week"}
            />
          )}
          {activeInvites !== null && (
            <StatCard
              label="Active invites"
              value={activeInvites}
              icon={Ticket}
              tone="sun"
              href="/admin/invites"
              hint={activeInvites === 0 ? "Create one for new members" : "Codes that still work"}
            />
          )}
          {moderation && (
            <StatCard
              label="To review"
              value={moderation.queue.total}
              icon={ShieldCheck}
              tone="teal"
              href="/admin/moderation"
              hint={moderation.sourcesConnected === 0 ? "Community spaces open soon" : moderation.queue.total === 0 ? "All caught up" : "Posts to approve"}
            />
          )}
          {moderation && (
            <StatCard
              label="Open reports"
              value={moderation.openReports}
              icon={Flag}
              tone="coral"
              href="/admin/reports"
              hint={moderation.openReports === 0 ? "Nothing reported" : "Confidential"}
            />
          )}
        </div>
      </Section>

      <div className="mt-12 grid gap-10 lg:grid-cols-3 lg:gap-8">
        <Section id="quick-actions" title="Quick actions" className="lg:col-span-2">
          <QuickActions actions={actions} />
          {isAdvisor && (
            <div className="mt-4 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8">
              <p className="mb-2.5 text-sm font-medium">Reset a password, change a role, or confirm consent:</p>
              <MemberSearch />
            </div>
          )}
        </Section>

        {members && (
          <Section id="roles" title="Who's here">
            <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
              <p className="text-sm text-muted-foreground">
                {plural(members.total, "account")}
                {members.paused > 0 ? ` · ${members.paused} paused` : ""}
              </p>
              <div className="mt-3">
                <RoleBreakdown byRole={members.byRole} total={members.total} />
              </div>
            </div>
          </Section>
        )}
      </div>

      {recent && (
        <Section
          id="recent-activity"
          className="mt-12"
          title="Recent activity"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/audit">
                Full audit log
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          }
        >
          {recent.length > 0 ? (
            <ol className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
              {recent.map((row) => (
                <AuditItem key={row.id} row={row} />
              ))}
            </ol>
          ) : (
            <p className="rounded-xl bg-card px-5 py-6 text-sm text-muted-foreground shadow-xs ring-1 ring-foreground/8">
              Nothing yet — changes to members, invites, moderation, and settings will be listed here.
            </p>
          )}
        </Section>
      )}
    </>
  );
}
