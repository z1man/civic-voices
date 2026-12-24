import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AppShell } from "@/components/app/app-shell";
import { requireUser } from "@/lib/auth/session";
import { getStats, levelForXp } from "@/lib/economy";
import { getUnreadCount, listNotifications } from "@/lib/notifications";
import { getSettings } from "@/lib/settings";
import { currentBanner } from "@/modules/announcements/dispatch";
import { countUnreadAnnouncements } from "@/modules/announcements/queries";
import { ForgetOldCopies } from "@/modules/classes/student/components/forget-old-copies";

export const metadata: Metadata = {
  title: { default: "My Hub", template: "%s · Civic Voices" },
  robots: { index: false, follow: false },
};

/** Members-only area. Every page below is signed-in only (requireUser redirects to /login). */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const [stats, unreadCount, notifications, banner, unreadAnnouncements, cookieStore] = await Promise.all([
    getStats(user.id),
    getUnreadCount(user.id),
    listNotifications(user.id, { limit: 12 }),
    getSettings().then((settings) => currentBanner(settings.announcement)),
    countUnreadAnnouncements(user),
    cookies(),
  ]);
  const level = levelForXp(stats.xp);

  return (
    <AppShell
      user={user}
      stats={{
        xp: stats.xp,
        coins: stats.coins,
        level: level.level,
        xpIntoLevel: level.xpIntoLevel,
        xpForNextLevel: level.xpForNextLevel,
        weeklyStreak: stats.weeklyStreak,
      }}
      notifications={notifications}
      unreadCount={unreadCount}
      announcement={banner}
      navCounts={{ "/announcements": unreadAnnouncements }}
      defaultSidebarOpen={cookieStore.get("sidebar_state")?.value !== "false"}
    >
      <ForgetOldCopies />
      {children}
    </AppShell>
  );
}
