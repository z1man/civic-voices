import "server-only";
import type { SessionUser } from "@/lib/auth/types";
import { getStats } from "@/lib/economy";
import { contentVersion } from "@/lib/moderation/version";
import { getUnreadCount } from "@/lib/notifications";
import type { Pulse } from "@/lib/pulse";
import { getSettings } from "@/lib/settings";
import { currentBanner } from "@/modules/announcements/dispatch";
import { countUnreadAnnouncements } from "@/modules/announcements/queries";

/**
 * What the frame around the members' pages shows besides the page: the bell, the banner, the numbers, and the menu, which
 * depends on the role. Other people change these, so `KeepFresh` compares the `pulse` with a newer one now and then.
 */
export async function getShell(user: SessionUser) {
  const [stats, unreadCount, banner, unreadAnnouncements] = await Promise.all([
    getStats(user.id),
    getUnreadCount(user.id),
    getSettings().then((settings) => currentBanner(settings.announcement)),
    countUnreadAnnouncements(user),
  ]);
  const state = contentVersion(user.role, user.consentStatus, String(stats.xp), String(unreadCount), String(unreadAnnouncements), JSON.stringify(banner));
  return { stats, unreadCount, banner, unreadAnnouncements, pulse: { state, release: process.env.APP_VERSION ?? "" } satisfies Pulse };
}
