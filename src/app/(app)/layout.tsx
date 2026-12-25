import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AppShell } from "@/components/app/app-shell";
import { KeepFresh } from "@/components/app/keep-fresh";
import { requireUser } from "@/lib/auth/session";
import { levelForXp } from "@/lib/economy";
import { listNotifications } from "@/lib/notifications";
import { ForgetOldCopies } from "@/modules/classes/student/components/forget-old-copies";
import { getShell } from "@/modules/hub/shell";

export const metadata: Metadata = {
  title: { default: "My Hub", template: "%s · Civic Voices" },
  robots: { index: false, follow: false },
};

/** Members-only area. Every page below is signed-in only (requireUser redirects to /login). */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const [{ stats, unreadCount, banner, unreadAnnouncements, pulse }, notifications, cookieStore] = await Promise.all([
    getShell(user),
    listNotifications(user.id, { limit: 12 }),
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
      <KeepFresh state={pulse.state} />
      <ForgetOldCopies />
      {children}
    </AppShell>
  );
}
