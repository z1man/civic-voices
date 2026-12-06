import "server-only";
import { Suspense } from "react";
import { can } from "@/lib/auth/permissions";
import type { Permission, SessionUser } from "@/lib/auth/types";
import type { ModuleId } from "@/modules/registry";
import { BlogHubWidget } from "@/modules/blog/components/hub-widget";
import { ForumHubWidget } from "@/modules/forum/components/hub-widget";
import { ContinueLearningWidget } from "@/modules/learn/components/hub-widget";
import { getContinueLearning } from "@/modules/learn/queries";
import { MeetingsHubWidget } from "@/modules/meetings/components/hub-widget";
import { MeetingsProfileWidget } from "@/modules/meetings/components/profile-widget";
import { PracticeHubWidget } from "@/modules/practice/components/hub-widget";
import { getDailyChallengeStatus, getPracticeSummary } from "@/modules/practice/queries";
import { QaHubWidget } from "@/modules/qa/components/hub-widget";
import { getSpeechSummary } from "@/modules/speech/queries";
import { VolunteerHubWidget } from "@/modules/volunteer/components/hub-widget";
import { HubCard, HubSection, HubSectionSkeleton } from "./components/hub-section";
import { BUILT_MODULES, isModuleBuilt } from "./config";
import type { PublicProfile } from "./queries";

/**
 * Extension points for other modules (see README.md → "Adding a hub widget").
 *
 * - `HUB_WIDGETS` render on the dashboard (/hub). `area: "main"` widgets appear in the wide column
 *   between "Next club meeting" and "What's new"; `area: "rail"` widgets appear in the side column
 *   after "Badges". Lower `order` renders first.
 * - `PROFILE_WIDGETS` render on member profiles (/u/[username]) after the badges.
 *
 * A widget only renders when its module is in `BUILT_MODULES` and the viewer has its `permission`.
 * `render` runs on the server: fetch inside it and return a `<HubSection>` (or null to stay hidden).
 * Errors thrown while `render` runs are logged and the widget is skipped, so one broken widget never
 * takes down the hub.
 */

export type HubWidgetProps = { user: SessionUser; now: Date };

export type HubWidget = {
  /** Stable id, e.g. "learn.continue" (React key + logs). */
  id: string;
  module: ModuleId;
  area: "main" | "rail";
  order: number;
  permission?: Permission;
  render: (props: HubWidgetProps) => React.ReactNode | Promise<React.ReactNode>;
};

export type ProfileWidgetProps = {
  viewer: SessionUser;
  profile: PublicProfile;
  isSelf: boolean;
  /** Self or admin — only then may a widget show private data (scores, history, hours). */
  canSeePrivate: boolean;
};

export type ProfileWidget = {
  id: string;
  module: ModuleId;
  order: number;
  permission?: Permission;
  render: (props: ProfileWidgetProps) => React.ReactNode | Promise<React.ReactNode>;
};

export const HUB_WIDGETS: readonly HubWidget[] = [
  {
    id: "learn.continue",
    module: "learn",
    area: "main",
    order: 20,
    permission: "learn.use",
    render: async ({ user }) => {
      const data = await getContinueLearning(user.id);
      return data ? <ContinueLearningWidget data={data} /> : null;
    },
  },
  {
    id: "practice.daily",
    module: "practice",
    area: "main",
    order: 30,
    permission: "learn.use",
    render: async ({ user, now }) => {
      const [daily, summary] = await Promise.all([
        getDailyChallengeStatus(user.id, now),
        getPracticeSummary(user.id),
      ]);
      return <PracticeHubWidget daily={daily} summary={summary} />;
    },
  },
  {
    id: "speech.summary",
    module: "speech",
    area: "rail",
    order: 40,
    permission: "learn.use",
    render: async ({ user }) => {
      const data = await getSpeechSummary(user.id);
      if (data.totalSpeeches === 0 && data.openFeedbackRequests === 0) return null;
      return (
        <HubSection id="speech-progress" title="Your voice is growing" eyebrow="Speech studio" emoji="microphone"
          tone="coral" href={data.openFeedbackRequests > 0 ? "/speech/feedback" : "/speech/log"}
          linkLabel={data.openFeedbackRequests > 0 ? "View feedback requests" : "My speech log"}>
          <HubCard>
            <p className="font-display text-2xl">{data.totalSpeeches} {data.totalSpeeches === 1 ? "speech" : "speeches"} practiced</p>
            <p className="mt-2 text-sm text-muted-foreground">{data.publishedFeedbackReceived} pieces of feedback received</p>
            {data.openFeedbackRequests > 0 && <p className="mt-3 text-sm font-medium text-coral-ink">{data.openFeedbackRequests} {data.openFeedbackRequests === 1 ? "request" : "requests"} awaiting your feedback</p>}
          </HubCard>
        </HubSection>
      );
    },
  },
  {
    id: "volunteer.hours",
    module: "volunteer",
    area: "rail",
    order: 50,
    permission: "rewards.earn",
    // Call async widgets as functions so WidgetSlot's try/catch covers their data loading.
    render: (props) => VolunteerHubWidget(props),
  },
  {
    id: "qa.help",
    module: "qa",
    area: "main",
    order: 40,
    permission: "content.post",
    render: (props) => QaHubWidget(props),
  },
  {
    id: "forum.recent",
    module: "forum",
    area: "main",
    order: 50,
    render: (props) => ForumHubWidget(props),
  },
  {
    id: "blog.drafts",
    module: "blog",
    area: "rail",
    order: 45,
    render: (props) => BlogHubWidget(props),
  },
  {
    id: "meetings.attendance",
    module: "meetings",
    area: "rail",
    order: 35,
    permission: "rewards.earn",
    render: (props) => MeetingsHubWidget(props),
  },
];

export const PROFILE_WIDGETS: readonly ProfileWidget[] = [
  {
    id: "meetings.attendance",
    module: "meetings",
    order: 20,
    render: (props) => MeetingsProfileWidget(props),
  },
];

type Gated = { id: string; module: ModuleId; order: number; permission?: Permission };

/** Widgets the viewer should see, in order (pure; exported for tests). */
export function selectWidgets<W extends Gated>(
  widgets: readonly W[],
  viewer: Pick<SessionUser, "role" | "banned" | "consentStatus">,
  built: readonly ModuleId[] = BUILT_MODULES,
): W[] {
  return widgets
    .filter((w) => isModuleBuilt(w.module, built) && (!w.permission || can(viewer, w.permission)))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

async function WidgetSlot<P>({ id, render, props }: { id: string; render: (props: P) => React.ReactNode | Promise<React.ReactNode>; props: P }) {
  let content: React.ReactNode = null;
  try {
    content = await render(props);
  } catch (error) {
    console.error(`[hub] widget "${id}" failed to render`, error);
  }
  return content;
}

/** Render the dashboard widgets for one area (nothing at all when there are none). */
export function HubWidgetArea({ area, user, now, widgets = HUB_WIDGETS }: { area: HubWidget["area"]; user: SessionUser; now: Date; widgets?: readonly HubWidget[] }) {
  const active = selectWidgets(
    widgets.filter((w) => w.area === area),
    user,
  );
  if (active.length === 0) return null;
  return (
    <>
      {active.map((widget) => (
        <Suspense key={widget.id} fallback={<HubSectionSkeleton />}>
          <WidgetSlot id={widget.id} render={widget.render} props={{ user, now }} />
        </Suspense>
      ))}
    </>
  );
}

/** Render the profile widgets for a profile view. */
export function ProfileWidgetArea({ widgets = PROFILE_WIDGETS, ...props }: ProfileWidgetProps & { widgets?: readonly ProfileWidget[] }) {
  const active = selectWidgets(widgets, props.viewer);
  if (active.length === 0) return null;
  return (
    <>
      {active.map((widget) => (
        <Suspense key={widget.id} fallback={<HubSectionSkeleton />}>
          <WidgetSlot id={widget.id} render={widget.render} props={props} />
        </Suspense>
      ))}
    </>
  );
}
