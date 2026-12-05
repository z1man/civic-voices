/** Public site navigation (client-safe). */
export const SITE_NAV = [
  { label: "About", href: "/about" },
  { label: "Schedule", href: "/schedule" },
  { label: "Blog", href: "/blog" },
  { label: "FAQ", href: "/faq" },
  { label: "Join", href: "/join" },
] as const;

export const SITE_POLICIES = [
  { label: "Community guidelines", href: "/guidelines" },
  { label: "Privacy", href: "/privacy" },
] as const;

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
