import "server-only";
import { revalidatePath } from "next/cache";
import { announcementPath, newsPath } from "./service";

const PUBLIC_PATHS = ["/news", "/news/feed.xml", "/", "/sitemap.xml"];
const MEMBER_PATHS = ["/announcements", "/hub"];
const STAFF_PATHS = ["/admin/announcements", "/admin"];

/** Refresh every page that shows announcements after staff changed one. A new banner touches every members page. */
export function revalidateAnnouncements(target: { id: string; slug: string; bannerChanged?: boolean }): void {
  if (target.bannerChanged) {
    revalidatePath("/", "layout");
    return;
  }
  const own = [announcementPath(target.slug), newsPath(target.slug), `/admin/announcements/${target.id}`, `/admin/announcements/${target.id}/edit`];
  for (const path of [...PUBLIC_PATHS, ...MEMBER_PATHS, ...STAFF_PATHS, ...own]) revalidatePath(path);
}

/** Refresh the reader's own pages after they opened or confirmed something. */
export function revalidateReading(slug?: string): void {
  for (const path of MEMBER_PATHS) revalidatePath(path);
  if (slug) revalidatePath(announcementPath(slug));
}
