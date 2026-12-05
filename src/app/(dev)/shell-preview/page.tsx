import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  PREVIEW_ANNOUNCEMENT,
  PREVIEW_MEMBER,
  PREVIEW_PENDING_MEMBER,
  PREVIEW_STATS,
  previewNotifications,
} from "@/app/(dev)/_preview/data";
import { HubPreview } from "@/app/(dev)/_preview/hub-preview";
import { AppShell } from "@/components/app/app-shell";

export const metadata: Metadata = { title: "App shell preview", robots: { index: false, follow: false } };

/**
 * Dev-only: the real <AppShell> with a fake signed-in user, so the shell can be reviewed without auth.
 * `?pending=1` shows an under-13 member awaiting consent; `?empty=1` shows no notifications/announcement.
 */
export default async function ShellPreviewPage(props: PageProps<"/shell-preview">) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await props.searchParams;
  const pending = params.pending === "1";
  const empty = params.empty === "1";
  const user = pending ? PREVIEW_PENDING_MEMBER : PREVIEW_MEMBER;
  const notifications = empty ? [] : previewNotifications();

  return (
    <AppShell
      user={user}
      stats={PREVIEW_STATS}
      notifications={notifications}
      unreadCount={notifications.filter((n) => !n.readAt).length}
      announcement={empty ? null : PREVIEW_ANNOUNCEMENT}
    >
      <HubPreview name={user.displayName.split(" ")[0]} />
    </AppShell>
  );
}
