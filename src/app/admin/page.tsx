import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarPlus, Flag, Hourglass, Megaphone, Presentation, ShieldCheck, Ticket, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireRole } from "@/lib/auth/session";
import { clubNow } from "@/lib/time";
import { AuditItem } from "@/modules/admin/components/audit/audit-list";
import {
  AttentionCard,
  attentionItems,
  feedbackAttentionItems,
  ideaAttentionItems,
  libraryAttentionItems,
  teachingAttentionItems,
} from "@/modules/admin/components/overview/attention";
import { NextMeetingCard } from "@/modules/admin/components/overview/next-meeting";
import { MemberSearch, QuickActions, RoleBreakdown, type QuickAction } from "@/modules/admin/components/overview/overview-widgets";
import { getAdminOverview, recentAuditEntries } from "@/modules/admin/queries";
import { greetingFor, plural } from "@/modules/admin/service";
import { runAnnouncementDispatch } from "@/modules/announcements/dispatch";
import { countReviewPosts } from "@/modules/blog/queries";
import { listStaffClasses } from "@/modules/classes/staff/queries";
import { countIdeas } from "@/modules/events/queries";
import { getFeedbackAttention } from "@/modules/feedback/queries";
import { getLibraryAttention } from "@/modules/resources/queries";
import { getVolunteerAttention } from "@/modules/volunteer/queries";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminOverviewPage() {
  const viewer = await requireRole("admin", "leader");
  const isAdvisor = can(viewer, "users.manage");
  const now = new Date();
  await runAnnouncementDispatch(now);
  const [overview, recent, feedback, blog, volunteer, teaching, library, ideas] = await Promise.all([
    getAdminOverview(viewer),
    can(viewer, "audit.view") ? recentAuditEntries(viewer, 6) : Promise.resolve(null),
    getFeedbackAttention(viewer),
    countReviewPosts(viewer),
    getVolunteerAttention(viewer),
    listStaffClasses(viewer, { now }),
    getLibraryAttention(viewer, now),
    can(viewer, "events.manage") ? countIdeas() : null,
  ]);
  const items = [
    ...teachingAttentionItems(teaching, now),
    ...feedbackAttentionItems(feedback),
    ...attentionItems(overview, { blog, volunteer }),
    ...libraryAttentionItems(library),
    ...ideaAttentionItems(ideas?.open ?? 0),
  ];
  const { moderation, members, activeInvites } = overview;

  const organize: QuickAction[] = [
    {
      href: "/admin/announcements/new",
      title: "Post an announcement",
      description: isAdvisor ? "For members, or for everyone on the news page." : "News and reminders for members.",
      icon: Megaphone,
      tone: "coral",
    },
    { href: "/admin/classes/new", title: "Start a class", description: "Sessions, materials, assignments, and grades.", icon: Presentation, tone: "grape" },
    { href: "/admin/events/new", title: "Plan an event", description: "Sign-ups, helpers, and check-in.", icon: CalendarPlus, tone: "sun" },
  ];
  const review: QuickAction = { href: "/admin/moderation", title: "Review posts", description: "Approve or hide what's waiting.", icon: ShieldCheck, tone: "teal" };
  const actions: QuickAction[] = isAdvisor
    ? [
        ...organize,
        { href: "/admin/invites#create", title: "Create an invite", description: "A code and printable QR card for a new member.", icon: Ticket, tone: "sky" },
        review,
        { href: "/admin/users?consent=pending", title: "Confirm parent consent", description: "Let under-13 members start posting.", icon: Hourglass, tone: "berry" },
      ]
    : [...organize, review, { href: "/admin/reports", title: "Check reports", description: "Confidential reports from members.", icon: Flag, tone: "sky" }];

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
