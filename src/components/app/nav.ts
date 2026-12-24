import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { isModuleLive, NAV_GROUPS, type NavGroupId, type NavItem } from "@/modules/registry";

type NavUser = Pick<SessionUser, "role" | "banned" | "consentStatus">;

/** Shipped nav items the user may see (`permission` checked with `can`). UI-only — routes still authorize. */
export function visibleNav(items: NavItem[], user: NavUser): NavItem[] {
  return items.filter((item) => isModuleLive(item.module) && (!item.permission || can(user, item.permission)));
}

/** Items grouped in NAV_GROUPS order; empty groups are dropped. */
export function groupNav(items: NavItem[]): { id: NavGroupId; label: string; items: NavItem[] }[] {
  return NAV_GROUPS.map((g) => ({ ...g, items: items.filter((i) => i.group === g.id) })).filter((g) => g.items.length > 0);
}

/** The nav href that best matches the pathname (longest prefix wins, so /hub/achievements beats /hub). */
export function activeHref(pathname: string, items: NavItem[]): string | null {
  let best: string | null = null;
  for (const item of items) {
    const match = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (match && (!best || item.href.length > best.length)) best = item.href;
  }
  return best;
}
