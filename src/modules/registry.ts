/**
 * Module registry — navigation metadata for the members area and admin console.
 * Shared by the AppShell/AdminShell sidebars, the hub, and the command palette.
 * Client-safe: icons are lucide components, no server imports.
 */
import type { LucideIcon } from "lucide-react";
import {
  Award,
  BookHeart,
  CalendarDays,
  ChefHat,
  ClipboardList,
  Flag,
  Gamepad2,
  GraduationCap,
  HandHeart,
  LayoutDashboard,
  ListChecks,
  MessageCircleQuestion,
  MessageSquareHeart,
  MessagesSquare,
  Mic,
  Newspaper,
  PenLine,
  ScrollText,
  Settings,
  ShieldCheck,
  Sprout,
  Ticket,
  Users,
  Zap,
  BookOpen,
} from "lucide-react";
import type { Permission } from "@/lib/auth/types";

export type ModuleId =
  | "site"
  | "hub"
  | "learn"
  | "practice"
  | "live"
  | "speech"
  | "writing"
  | "forum"
  | "qa"
  | "meetings"
  | "volunteer"
  | "yearbook"
  | "blog"
  | "farm"
  | "kitchen"
  | "arcade"
  | "feedback"
  | "admin";

export type NavGroupId = "home" | "learn" | "community" | "club" | "play";

export type NavItem = {
  module: ModuleId;
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
  group: NavGroupId;
  /** Only show when the user has this permission. */
  permission?: Permission;
  /** Accent used for module tiles on the hub. */
  tone: "teal" | "coral" | "sun" | "leaf" | "sky" | "grape" | "berry" | "ink";
  /** Fluent emoji key used for playful tiles (see `@/lib/emoji`). */
  emoji: string;
};

export const NAV_GROUPS: { id: NavGroupId; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "learn", label: "Learn" },
  { id: "community", label: "Community" },
  { id: "club", label: "Club" },
  { id: "play", label: "Play" },
];

export const APP_NAV: NavItem[] = [
  { module: "hub", label: "My Hub", href: "/hub", icon: LayoutDashboard, group: "home", tone: "teal", emoji: "house", description: "Your next meeting, progress, and what's new." },
  { module: "hub", label: "Achievements", href: "/hub/achievements", icon: Award, group: "home", tone: "sun", emoji: "trophy", description: "Badges, levels, and club goals." },
  { module: "feedback", label: "Feedback", href: "/feedback", icon: MessageSquareHeart, group: "home", tone: "berry", emoji: "thought-balloon", permission: "feedback.submit", description: "Tell the team what to fix or build next, and see what changed." },

  { module: "learn", label: "Courses", href: "/learn", icon: GraduationCap, group: "learn", tone: "teal", emoji: "graduation-cap", description: "Short lessons on writing, speaking, and civics." },
  { module: "practice", label: "Practice", href: "/practice", icon: ListChecks, group: "learn", tone: "sky", emoji: "bullseye", description: "Quizzes and a daily challenge to sharpen your skills." },
  { module: "live", label: "Live Quiz", href: "/live", icon: Zap, group: "learn", tone: "grape", emoji: "high-voltage", description: "Play a live quiz together during meetings." },
  { module: "speech", label: "Speech Studio", href: "/speech", icon: Mic, group: "learn", tone: "coral", emoji: "microphone", description: "Timer, impromptu topics, speech log, and feedback." },
  { module: "writing", label: "Writing Lab", href: "/writing", icon: PenLine, group: "learn", tone: "berry", emoji: "memo", description: "Draft, revise, and give kind peer feedback." },

  { module: "forum", label: "Forum", href: "/forum", icon: MessagesSquare, group: "community", tone: "teal", emoji: "speech-balloon", description: "Members-only discussions, moderated with care." },
  { module: "qa", label: "Q&A", href: "/qa", icon: MessageCircleQuestion, group: "community", tone: "sky", emoji: "red-question-mark", description: "Ask questions and help each other learn." },
  { module: "yearbook", label: "Yearbook", href: "/yearbook", icon: BookHeart, group: "community", tone: "berry", emoji: "open-book", description: "Our class pages, alumni, and signatures." },
  { module: "blog", label: "Blog Studio", href: "/studio/blog", icon: Newspaper, group: "community", tone: "ink", emoji: "newspaper", permission: "blog.write", description: "Write posts for the public club blog." },

  { module: "meetings", label: "Meetings", href: "/meetings", icon: CalendarDays, group: "club", tone: "coral", emoji: "calendar", description: "Schedule, agendas, RSVP, and check-in." },
  { module: "volunteer", label: "Volunteer", href: "/volunteer", icon: HandHeart, group: "club", tone: "leaf", emoji: "handshake", description: "Opportunities in Bellevue and your service hours." },

  { module: "farm", label: "Farm", href: "/farm", icon: Sprout, group: "play", tone: "leaf", emoji: "seedling", description: "Grow crops, help classmates, and harvest." },
  { module: "kitchen", label: "Kitchen", href: "/kitchen", icon: ChefHat, group: "play", tone: "sun", emoji: "cooking", description: "Cook dishes from your harvest and fill orders." },
  { module: "arcade", label: "Arcade", href: "/arcade", icon: Gamepad2, group: "play", tone: "grape", emoji: "video-game", description: "Quick brain games and classic arcade fun." },
];

export const ADMIN_NAV: NavItem[] = [
  { module: "admin", label: "Overview", href: "/admin", icon: LayoutDashboard, group: "home", tone: "ink", emoji: "bar-chart", permission: "content.moderate", description: "Club activity at a glance." },
  { module: "feedback", label: "Feedback", href: "/admin/feedback", icon: MessageSquareHeart, group: "home", tone: "berry", emoji: "thought-balloon", permission: "feedback.manage", description: "Member feedback, replies, and site updates." },
  { module: "admin", label: "Moderation", href: "/admin/moderation", icon: ShieldCheck, group: "community", tone: "teal", emoji: "shield", permission: "content.moderate", description: "Approve or hide member content." },
  { module: "admin", label: "Reports", href: "/admin/reports", icon: Flag, group: "community", tone: "coral", emoji: "triangular-flag", permission: "content.moderate", description: "Reports from members." },
  { module: "meetings", label: "Meetings", href: "/admin/meetings", icon: CalendarDays, group: "club", tone: "coral", emoji: "calendar", permission: "meetings.manage", description: "Agendas, minutes, attendance." },
  { module: "learn", label: "Courses", href: "/admin/courses", icon: BookOpen, group: "learn", tone: "teal", emoji: "books", permission: "courses.manage", description: "Create and edit lessons." },
  { module: "practice", label: "Quizzes", href: "/admin/quizzes", icon: ClipboardList, group: "learn", tone: "sky", emoji: "clipboard", permission: "quizzes.manage", description: "Build quizzes and question banks." },
  { module: "blog", label: "Blog review", href: "/admin/blog", icon: Newspaper, group: "community", tone: "ink", emoji: "newspaper", permission: "blog.publish", description: "Review and publish posts." },
  { module: "volunteer", label: "Volunteer hours", href: "/admin/volunteer", icon: HandHeart, group: "club", tone: "leaf", emoji: "handshake", permission: "volunteer.approve", description: "Approve service hours and post opportunities." },
  { module: "admin", label: "Members", href: "/admin/users", icon: Users, group: "club", tone: "grape", emoji: "busts", permission: "users.manage", description: "Roles, consent, password resets." },
  { module: "admin", label: "Invites", href: "/admin/invites", icon: Ticket, group: "club", tone: "sun", emoji: "ticket", permission: "invites.manage", description: "Invite codes for new members." },
  { module: "admin", label: "Settings", href: "/admin/settings", icon: Settings, group: "club", tone: "ink", emoji: "gear", permission: "settings.manage", description: "Announcement, moderation, leaderboards." },
  { module: "admin", label: "Audit log", href: "/admin/audit", icon: ScrollText, group: "club", tone: "ink", emoji: "scroll", permission: "audit.view", description: "Who changed what, and when." },
];

/** Module ownership: which agent/wave builds what (documentation for orchestration). */
export const MODULE_OWNERSHIP: Record<ModuleId, { wave: 0 | 1 | 2; routes: string[] }> = {
  site: { wave: 1, routes: ["(site)/", "(site)/about", "(site)/schedule", "(site)/join", "(site)/faq", "(site)/guidelines", "(site)/privacy"] },
  blog: { wave: 1, routes: ["(site)/blog/**", "(app)/studio/blog/**", "admin/blog/**"] },
  forum: { wave: 1, routes: ["(app)/forum/**"] },
  qa: { wave: 1, routes: ["(app)/qa/**"] },
  learn: { wave: 1, routes: ["(app)/learn/**", "admin/courses/**"] },
  practice: { wave: 1, routes: ["(app)/practice/**", "admin/quizzes/**"] },
  meetings: { wave: 1, routes: ["(app)/meetings/**", "admin/meetings/**", "(site)/calendar.ics"] },
  speech: { wave: 1, routes: ["(app)/speech/**"] },
  admin: { wave: 1, routes: ["admin/", "admin/users", "admin/invites", "admin/moderation", "admin/reports", "admin/settings", "admin/audit"] },
  hub: { wave: 2, routes: ["(app)/hub/**", "(app)/u/[username]"] },
  live: { wave: 2, routes: ["(app)/live/**", "api/live/**"] },
  writing: { wave: 2, routes: ["(app)/writing/**"] },
  volunteer: { wave: 2, routes: ["(app)/volunteer/**", "admin/volunteer/**"] },
  yearbook: { wave: 2, routes: ["(app)/yearbook/**"] },
  farm: { wave: 2, routes: ["(app)/farm/**"] },
  kitchen: { wave: 2, routes: ["(app)/kitchen/**"] },
  arcade: { wave: 2, routes: ["(app)/arcade/**"] },
  feedback: { wave: 2, routes: ["(app)/feedback/**", "admin/feedback/**", "api/agent/**"] },
};
