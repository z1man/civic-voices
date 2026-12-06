import { Suspense } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { Highlight } from "@/components/shared/highlight";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { BADGES } from "@/lib/badges/catalog";
import { formatClub } from "@/lib/time";
import type { HubDashboard } from "../queries";
import {
  badgeStatuses,
  exploreGroups,
  greetingFor,
  hubTagline,
  nextBadgeGoal,
  summarizeNextMeeting,
} from "../service";
import { HubWidgetArea } from "../widgets";
import { ConsentExplainer } from "./consent-explainer";
import { ExploreGrid } from "./explore-grid";
import { DailyCheckIn, HubArrival } from "./hub-arrival";
import { HubSection } from "./hub-section";
import { NextMeetingCard, NextMeetingCardSkeleton } from "./next-meeting-card";
import { NotificationFeed } from "./notification-list";
import { GuestNote, ProfileSummaryCard, RecentBadges } from "./rail-cards";
import { StatsRow } from "./stats-row";

export type HubDashboardViewProps = {
  user: SessionUser;
  data: HubDashboard;
  now: Date;
  arrival: { welcome: boolean; denied: boolean; passwordChanged: boolean };
};

/**
 * /hub — the member's home base. Layout (desktop): greeting → [consent explainer] → private stats →
 * main column (next meeting, `main` widgets, notifications) + rail (profile, badges, `rail` widgets)
 * → Explore. On mobile everything stacks in that order.
 */
export function HubDashboardView({ user, data, now, arrival }: HubDashboardViewProps) {
  const greeting = greetingFor(user, now);
  const meeting = summarizeNextMeeting(now);
  const earns = can(user, "rewards.earn");
  const goal = earns ? nextBadgeGoal(badgeStatuses(data.badges, data.stats)) : null;

  return (
    <>
      <PageHeader
        size="hero"
        eyebrow={formatClub(now, "EEEE, MMMM d")}
        title={
          <>
            {greeting.salutation}, <Highlight animate>{greeting.name}</Highlight>
          </>
        }
        description={hubTagline(now, data.taglineMeeting)}
        emoji={greeting.emoji}
        tone="sun"
      />

      {user.consentStatus === "pending" && (
        <div className="mb-8">
          <ConsentExplainer />
        </div>
      )}

      {earns ? <StatsRow stats={data.stats} badgeCount={data.badges.length} totalBadges={BADGES.length} /> : <GuestNote />}

      <div className="mt-12 grid gap-x-8 gap-y-12 lg:grid-cols-12">
        <div className="min-w-0 space-y-12 lg:col-span-7">
          <HubSection id="next-meeting" eyebrow="Up next" emoji="calendar" tone="coral" title="Next club meeting">
            <Suspense fallback={<NextMeetingCardSkeleton />}>
              <NextMeetingCard user={user} now={now} fallback={meeting} />
            </Suspense>
          </HubSection>

          <HubWidgetArea area="main" user={user} now={now} />

          <HubSection
            id="whats-new"
            eyebrow="What's new"
            emoji="bell"
            tone="sun"
            title="Notifications"
            href="/hub/notifications"
            linkLabel={data.unreadCount > 0 ? `See all · ${data.unreadCount} new` : "See all"}
          >
            {data.notifications.length > 0 ? (
              <NotificationFeed items={data.notifications} />
            ) : (
              <EmptyState
                size="sm"
                level={3}
                emoji="bell"
                tone="sun"
                title="You're all caught up"
                description="Replies, badges, and club news will show up here."
              />
            )}
          </HubSection>
        </div>

        <div className="min-w-0 space-y-12 lg:col-span-5">
          <HubSection
            id="you"
            eyebrow="You"
            emoji="busts"
            tone="teal"
            title={user.role === "member" || user.role === "leader" ? "How classmates see you" : "How members see you"}
          >
            <ProfileSummaryCard user={user} />
          </HubSection>

          {earns && (
            <HubSection
              id="badges"
              eyebrow="Achievements"
              emoji="trophy"
              tone="sun"
              title="Recent badges"
              href="/hub/achievements"
              linkLabel="All badges"
            >
              <RecentBadges badges={data.badges} goal={goal} />
            </HubSection>
          )}

          <HubWidgetArea area="rail" user={user} now={now} />
        </div>
      </div>

      <HubSection
        id="explore"
        className="mt-14"
        eyebrow="Explore"
        emoji="compass"
        tone="teal"
        title="Everything in the club"
        description="New spaces open during the year — here's what's ready and what's on the way."
      >
        <ExploreGrid groups={exploreGroups(user)} />
      </HubSection>

      <HubArrival
        welcome={arrival.welcome}
        denied={arrival.denied}
        passwordChanged={arrival.passwordChanged}
        name={greeting.name}
        avatar={user.avatar}
        consentPending={user.consentStatus === "pending"}
      />
      {data.canClaimDaily && <DailyCheckIn quiet={arrival.welcome} />}
    </>
  );
}
