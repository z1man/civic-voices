import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { NotificationsPanel } from "@/modules/hub/components/notification-list";
import { listNotificationsPage } from "@/modules/hub/queries";
import { groupByClubDay, parseCursor, parseNotificationFilter } from "@/modules/hub/service";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage(props: PageProps<"/hub/notifications">) {
  const [user, params] = await Promise.all([requireUser(), props.searchParams]);
  const filter = parseNotificationFilter(params.filter);
  const before = parseCursor(params.before);
  const page = await listNotificationsPage(user.id, { filter, before });

  const base = filter === "unread" ? "/hub/notifications?filter=unread" : "/hub/notifications";
  const olderHref = page.nextCursor ? `${base}${base.includes("?") ? "&" : "?"}before=${page.nextCursor}` : null;

  const empty = before ? (
    <EmptyState
      size="md"
      level={2}
      emoji="open-book"
      tone="sky"
      title="No older notifications"
      description="You've reached the beginning of your notifications."
      action={
        <Button asChild variant="outline">
          <Link href={base}>Back to newest</Link>
        </Button>
      }
    />
  ) : filter === "unread" ? (
    <EmptyState
      size="md"
      level={2}
      emoji="party-popper"
      tone="leaf"
      title="You're all caught up"
      description="No unread notifications. Nice work staying on top of things!"
      action={
        <Button asChild variant="outline">
          <Link href="/hub/notifications">See all notifications</Link>
        </Button>
      }
    />
  ) : (
    <EmptyState
      size="md"
      level={2}
      emoji="bell"
      tone="sun"
      title="No notifications yet"
      description="When someone replies to you, you earn a badge, or the club has news, it will show up here."
      action={
        <Button asChild variant="outline">
          <Link href="/hub">Back to My Hub</Link>
        </Button>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Replies, badges, and club news — newest first."
        emoji="bell"
        tone="sun"
        breadcrumb={[{ label: "My Hub", href: "/hub" }, { label: "Notifications" }]}
      />
      <NotificationsPanel
        groups={groupByClubDay(page.items)}
        filter={filter}
        unreadCount={page.unreadCount}
        olderHref={olderHref}
        newestHref={before ? base : null}
        empty={empty}
      />
    </>
  );
}
