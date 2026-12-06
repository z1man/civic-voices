import "server-only";
import { revalidatePath } from "next/cache";

const PUBLIC_PATHS = ["/blog", "/blog/feed.xml", "/", "/sitemap.xml"];
const MEMBER_PATHS = ["/studio/blog", "/admin/blog", "/admin", "/hub"];

/** Refresh the public blog (list, post, feed, home page, sitemap) and the studio/review pages after a change. */
export function revalidateBlog(target: { id?: string; slug?: string | null } = {}): void {
  for (const path of [...PUBLIC_PATHS, ...MEMBER_PATHS]) revalidatePath(path);
  if (target.slug) revalidatePath(`/blog/${target.slug}`);
  if (target.id) {
    revalidatePath(`/studio/blog/${target.id}`);
    revalidatePath(`/admin/blog/${target.id}`);
  }
}

/**
 * Best effort for code that may run outside a request (the shared moderation queue's adapters, scripts,
 * tests): `revalidatePath` throws without a Next.js request store, and public pages are rendered per
 * request anyway.
 */
export function tryRevalidateBlog(target: { id?: string; slug?: string | null } = {}): void {
  try {
    revalidateBlog(target);
  } catch {
    // No request context — nothing is cached outside a request.
  }
}
