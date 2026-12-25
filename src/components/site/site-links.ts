/** Public site navigation (client-safe). */
export type SiteLink = {
  label: string;
  href: string;
  /** Other sections that belong to this item, e.g. the blog under "News". */
  also?: readonly string[];
};

/** Header and mobile menu, in order. "Join" is styled as the call to action. */
export const SITE_NAV: readonly SiteLink[] = [
  { label: "Courses", href: "/courses", also: ["/certificates"] },
  { label: "Events", href: "/events" },
  { label: "Schedule", href: "/schedule" },
  { label: "News", href: "/news", also: ["/blog"] },
  { label: "Guide", href: "/guide" },
  { label: "About", href: "/about", also: ["/faq"] },
  { label: "Join", href: "/join" },
];

/** Footer columns: everything public, grouped. */
export const SITE_LEARN: readonly SiteLink[] = [
  { label: "Courses", href: "/courses" },
  { label: "Events", href: "/events" },
  { label: "Meeting schedule", href: "/schedule" },
  { label: "Check a certificate", href: "/certificates" },
];

export const SITE_CLUB: readonly SiteLink[] = [
  { label: "About", href: "/about" },
  { label: "News", href: "/news" },
  { label: "Blog", href: "/blog" },
  { label: "FAQ", href: "/faq" },
  { label: "Join", href: "/join" },
];

export const SITE_POLICIES: readonly SiteLink[] = [
  { label: "Community guidelines", href: "/guidelines" },
  { label: "Privacy", href: "/privacy" },
];

const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function isActiveLink(pathname: string, link: SiteLink): boolean {
  return [link.href, ...(link.also ?? [])].some((href) => within(pathname, href));
}
