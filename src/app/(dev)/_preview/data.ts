/*
 * Fake data for the dev-only design previews (/styleguide, /shell-preview). Never import from app code.
 */
import type { ShellStats } from "@/components/app/app-shell";
import type { SessionUser } from "@/lib/auth/types";
import type { NotificationItem } from "@/lib/notifications";
import type { Announcement } from "@/lib/settings";

export const PREVIEW_MEMBER: SessionUser = {
  id: "preview-member",
  username: "maya_r",
  displayName: "Maya R.",
  role: "leader",
  grade: 8,
  ageBand: "teen",
  consentStatus: "not_required",
  avatar: { emoji: "fox", color: "teal" },
  mustChangePassword: false,
  banned: false,
};

export const PREVIEW_PENDING_MEMBER: SessionUser = {
  ...PREVIEW_MEMBER,
  id: "preview-pending",
  username: "leo_k",
  displayName: "Leo K.",
  role: "member",
  grade: 6,
  ageBand: "under13",
  consentStatus: "pending",
  avatar: { emoji: "penguin", color: "sky" },
};

export const PREVIEW_ADMIN: SessionUser = {
  ...PREVIEW_MEMBER,
  id: "preview-admin",
  username: "ms_liu",
  displayName: "Ms. Liu",
  role: "admin",
  grade: null,
  ageBand: "adult",
  avatar: { emoji: "owl", color: "grape" },
};

export const PREVIEW_STATS: ShellStats = {
  xp: 420,
  coins: 85,
  level: 3,
  xpIntoLevel: 120,
  xpForNextLevel: 300,
  weeklyStreak: 3,
};

export const PREVIEW_ANNOUNCEMENT: Announcement = {
  text: "Club fair is next Tuesday — bring a friend who loves to write or speak!",
  href: "/meetings",
  tone: "celebrate",
};

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

export function previewNotifications(): NotificationItem[] {
  return [
    {
      id: "n1",
      type: "reply",
      title: "Jonah P. replied to your thread “Ideas for the Bellevue park cleanup”",
      body: "Love this! I can bring gloves and a few trash grabbers.",
      href: "/forum",
      emoji: "speech-balloon",
      readAt: null,
      createdAt: minutesAgo(6),
    },
    {
      id: "n2",
      type: "badge",
      title: "You earned the “First Speech” badge",
      body: "You logged your first speech in the Speech Studio.",
      href: "/hub/achievements",
      emoji: "sports-medal",
      readAt: null,
      createdAt: minutesAgo(95),
    },
    {
      id: "n3",
      type: "meeting",
      title: "Agenda posted for Tuesday’s meeting",
      body: null,
      href: "/meetings",
      emoji: "calendar",
      readAt: minutesAgo(60 * 20),
      createdAt: minutesAgo(60 * 26),
    },
  ];
}

export const PREVIEW_PEOPLE = [
  { username: "jonah_p", displayName: "Jonah P.", avatar: { emoji: "panda", color: "leaf" }, role: "member" },
  { username: "ava_t", displayName: "Ava T.", avatar: { emoji: "unicorn", color: "berry" }, role: "leader" },
  { username: "sam_w", displayName: "Sam W.", avatar: { emoji: "octopus", color: "coral" }, role: "alumni" },
  { username: "ms_liu", displayName: "Ms. Liu", avatar: { emoji: "owl", color: "grape" }, role: "admin" },
] as const;
