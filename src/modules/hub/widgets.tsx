import "server-only";
import { Suspense } from "react";
import { can } from "@/lib/auth/permissions";
import type { Permission, SessionUser } from "@/lib/auth/types";
import type { ModuleId } from "@/modules/registry";
import { HubSectionSkeleton } from "./components/hub-section";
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

// M2+ modules add entries here, e.g.
// { id: "learn.continue", module: "learn", area: "main", order: 20,
//   render: async ({ user }) => <ContinueLearning data={await getContinueLearning(user.id)} /> },
export const HUB_WIDGETS: readonly HubWidget[] = [];

// e.g. { id: "forum.recent-posts", module: "forum", order: 10, render: async (p) => … }
export const PROFILE_WIDGETS: readonly ProfileWidget[] = [];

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
