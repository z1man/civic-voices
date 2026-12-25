import { Suspense } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { Highlight } from "@/components/shared/highlight";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { DEFAULT_AVATAR, type SessionUser } from "@/lib/auth/types";
import { formatClub } from "@/lib/time";
import { HappeningNow, YourWeek } from "@/modules/calendar/components/your-week";
import { getUpcoming, type Upcoming } from "@/modules/calendar/queries";
import type { HubDashboard } from "../queries";
import { badgeStatuses, exploreGroups, greetingFor, hubTagline, nextBadgeGoal, summarizeNextMeeting } from "../service";
import { HubWidgetArea } from "../widgets";
import { ConsentExplainer } from "./consent-explainer";
import { ExploreGrid } from "./explore-grid";
import { DailyCheckIn, HubArrival } from "./hub-arrival";
import { HubCard, HubSection } from "./hub-section";
import { NextMeetingCard, NextMeetingCardSkeleton } from "./next-meeting-card";
import { NotificationFeed } from "./notification-list";
import { ProgressCard } from "./progress-card";
import { GuestNote, ProfileSummaryCard } from "./rail-cards";

export type HubDashboardViewProps = {
  user: SessionUser;
  data: HubDashboard;
  now: Date;
  arrival: { welcome: boolean; denied: boolean; passwordChanged: boolean };
};

async function WeekCard({ upcoming, now }: { upcoming: Promise<Upcoming>; now: Date }) {
  const { items, next } = await upcoming;
  return <YourWeek items={items} next={next} now={now} />;
}

async function LiveBanner({ upcoming, now }: { upcoming: Promise<Upcoming>; now: Date }) {
  const { items } = await upcoming;
  const live = items.filter((item) => item.kind !== "deadline" && item.status === "scheduled" && item.startsAt.getTime() <= now.getTime());
  if (live.length === 0) return null;
  return (
    <div className="mb-8 space-y-2">
      {live.map((item) => (
        <HappeningNow key={item.key} item={item} />
      ))}
    </div>
  );
}

/**
 * /hub — the member's home base, ordered by "what do I do next?": anything happening now, the next meeting and the
 * week ahead, announcements, then things to continue (main column) beside private progress (rail), and finally
 * every space in the club. On phones everything stacks in that order.
 */
export function HubDashboardView({ user, data, now, arrival }: HubDashboardViewProps) {
  const greeting = greetingFor(user, now);
  const meeting = summarizeNextMeeting(now);
  const earns = can(user, "rewards.earn");
  // Badges from spaces that haven't opened yet don't count toward the total.
  const statuses = badgeStatuses(data.badges, data.stats).filter((status) => status.available || status.earned);
  const isDefaultAvatar = user.avatar.emoji === DEFAULT_AVATAR.emoji && user.avatar.color === DEFAULT_AVATAR.color;
  const upcoming = getUpcoming(user, now);

  return (
    <>
      <PageHeader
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
      <Suspense fallback={null}>
        <LiveBanner upcoming={upcoming} now={now} />
      </Suspense>

      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-12">
        <HubSection id="next-meeting" className="lg:col-span-7" title="Next club meeting" href="/meetings" linkLabel="All meetings">
          <Suspense fallback={<NextMeetingCardSkeleton />}>
            <NextMeetingCard user={user} now={now} fallback={meeting} />
          </Suspense>
        </HubSection>
        <HubSection id="your-week" className="lg:col-span-5" title="Your week" href="/hub/calendar" linkLabel="Calendar">
          <Suspense
            fallback={
              <HubCard aria-hidden className="h-56">
                {null}
              </HubCard>
            }
          >
            <WeekCard upcoming={upcoming} now={now} />
          </Suspense>
        </HubSection>
      </div>

      <div className="mt-12 empty:hidden">
        <HubWidgetArea area="top" user={user} now={now} />
      </div>

      <div className="mt-12 grid gap-x-8 gap-y-12 lg:grid-cols-12">
        <div className="min-w-0 space-y-12 lg:col-span-7">
          <HubWidgetArea area="main" user={user} now={now} />
        </div>

        <div className="min-w-0 space-y-12 lg:col-span-5">
          {earns ? (
            <HubSection id="progress" title="Your progress">
              <ProgressCard stats={data.stats} badges={data.badges} totalBadges={statuses.length} goal={nextBadgeGoal(statuses)} />
            </HubSection>
          ) : (
            <GuestNote />
          )}
          {isDefaultAvatar && (
            <HubSection id="you" title={user.role === "member" || user.role === "leader" ? "How classmates see you" : "How members see you"}>
              <ProfileSummaryCard user={user} />
            </HubSection>
          )}
          <HubWidgetArea area="rail" user={user} now={now} />
          <HubSection
            id="whats-new"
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
                description="Replies, grades, badges, and club news will show up here."
              />
            )}
          </HubSection>
        </div>
      </div>

      <HubSection id="explore" className="mt-14" title="Everything in the club">
        <ExploreGrid groups={exploreGroups(user)} />
      </HubSection>

      <HubArrival
        welcome={arrival.welcome}
        denied={arrival.denied}
        passwordChanged={arrival.passwordChanged}
        name={greeting.name}
        avatar={user.avatar}
        consentPending={user.consentStatus === "pending"}
        guest={!earns}
      />
      {data.canClaimDaily && <DailyCheckIn quiet={arrival.welcome} />}
    </>
  );
}
