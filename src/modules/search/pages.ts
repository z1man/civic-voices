/** Pages and quick actions for the search palette and results page (client-safe). */
import {
  BookOpenText,
  CalendarPlus,
  LifeBuoy,
  Megaphone,
  MessageCircleQuestion,
  MessageSquarePlus,
  PenLine,
  Presentation,
  Settings,
  Share2,
  type LucideIcon,
} from "lucide-react";
import { visibleNav } from "@/components/app/nav";
import { can } from "@/lib/auth/permissions";
import type { Permission, SessionUser } from "@/lib/auth/types";
import type { SearchQuery } from "@/lib/search/types";
import { ADMIN_NAV, APP_NAV, type NavItem } from "@/modules/registry";

type Viewer = Pick<SessionUser, "role" | "banned" | "consentStatus">;

export type PageLink = Pick<NavItem, "label" | "href" | "icon" | "description"> & { admin: boolean; keywords: string };

const toLink = (item: NavItem, admin: boolean): PageLink => ({
  label: admin && item.href !== "/admin" ? `Admin: ${item.label}` : admin ? "Admin console" : item.label,
  href: item.href,
  icon: item.icon,
  description: item.description,
  admin,
  keywords: `${item.label} ${item.keywords ?? ""} ${item.description}`.toLowerCase(),
});

/** Pages that live in the account menu instead of the sidebar. */
const ACCOUNT_PAGES: Pick<PageLink, "label" | "href" | "icon" | "description" | "keywords">[] = [
  { label: "Settings", href: "/hub/settings", icon: Settings, description: "Your display name, avatar, theme, and password.", keywords: "settings profile avatar display name password theme dark mode account" },
  { label: "Help", href: "/hub/help", icon: LifeBuoy, description: "Short answers for getting things done.", keywords: "help how to support faq questions" },
  { label: "User guide", href: "/guide", icon: BookOpenText, description: "Every task step by step, with pictures.", keywords: "user guide manual handbook help how to instructions tutorial" },
];

/** Every page the viewer can open from a menu, members' pages first. */
export function pageLinks(viewer: Viewer): PageLink[] {
  return [...visibleNav(APP_NAV, viewer).map((item) => toLink(item, false)), ...visibleNav(ADMIN_NAV, viewer).map((item) => toLink(item, true))];
}

/** Pages whose name, keywords or description contain every word; name matches first. */
export function matchPages(viewer: Viewer, query: SearchQuery, limit = 6): PageLink[] {
  const links = [...pageLinks(viewer), ...ACCOUNT_PAGES.map((page) => ({ ...page, admin: false }))];
  const inName = (link: PageLink) => query.terms.some((term) => link.label.toLowerCase().includes(term));
  return links
    .filter((link) => query.terms.every((term) => link.keywords.includes(term) || link.label.toLowerCase().includes(term)))
    .sort((a, b) => Number(inName(b)) - Number(inName(a)) || Number(a.admin) - Number(b.admin))
    .slice(0, limit);
}

export type QuickAction = { label: string; href: string; icon: LucideIcon; permission: Permission };

const QUICK_ACTIONS: QuickAction[] = [
  { label: "Ask a question", href: "/qa/ask", icon: MessageCircleQuestion, permission: "content.post" },
  { label: "Start a discussion", href: "/forum/new", icon: MessageSquarePlus, permission: "content.post" },
  { label: "Start a piece of writing", href: "/writing/new", icon: PenLine, permission: "learn.use" },
  { label: "Share a resource", href: "/resources/new", icon: Share2, permission: "content.post" },
  { label: "New announcement", href: "/admin/announcements/new", icon: Megaphone, permission: "announcements.publish" },
  { label: "New event", href: "/admin/events/new", icon: CalendarPlus, permission: "events.manage" },
  { label: "New class", href: "/admin/classes/new", icon: Presentation, permission: "classes.manage" },
];

export function quickActions(viewer: Viewer): QuickAction[] {
  return QUICK_ACTIONS.filter((action) => can(viewer, action.permission));
}

/** Actions whose name contains every word ("new event", "question"). */
export function matchActions(viewer: Viewer, query: SearchQuery): QuickAction[] {
  return quickActions(viewer).filter((action) => query.terms.every((term) => action.label.toLowerCase().includes(term)));
}
