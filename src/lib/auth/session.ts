import "server-only";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { getAuth, type Auth } from "./auth";
import { toSessionUser } from "./session-user";
import type { Role, SessionUser } from "./types";
import { safeNextPath } from "./validation";

export { isBannedNow, toSessionUser } from "./session-user";

/** Header set by `src/proxy.ts` with the current request path (without the query string). */
export const PATHNAME_HEADER = "x-pathname";
/** Header set by `src/proxy.ts` with the current query string (including "?", or empty). */
export const SEARCH_HEADER = "x-search";

/**
 * The signed-in user (narrow shape) or `null` when signed out, banned, or the session is invalid.
 * Cached per request (React `cache`), so layouts and pages can both call it cheaply.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  // Outside the try: during static rendering this throws Next's "dynamic usage" signal, which must
  // propagate so the route is rendered per request.
  const requestHeaders = await headers();
  let result: Awaited<ReturnType<Auth["api"]["getSession"]>>;
  try {
    result = await getAuth().api.getSession({ headers: requestHeaders });
  } catch (error) {
    unstable_rethrow(error);
    console.error("[auth] getSession failed", error);
    return null;
  }
  if (!result?.user) return null;
  const sessionUser = toSessionUser(result.user);
  return sessionUser.banned ? null : sessionUser;
});

/** The current path + query from the proxy headers, sanitized for use as a `next` redirect. */
async function currentPath(): Promise<string> {
  const h = await headers();
  const path = h.get(PATHNAME_HEADER) ?? "/hub";
  const search = h.get(SEARCH_HEADER) ?? "";
  return safeNextPath(`${path}${search}`) ?? "/hub";
}

/** The `/login?next=…` URL for the current request. */
export async function loginUrlForCurrentPath(): Promise<string> {
  return `/login?next=${encodeURIComponent(await currentPath())}`;
}

/**
 * Require a signed-in, non-banned user. Redirects to `/login?next=<path>` when signed out,
 * and to `/change-password` when `mustChangePassword` is set (unless `allowPasswordChange`).
 */
export async function requireUser(opts?: { allowPasswordChange?: boolean }): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(await loginUrlForCurrentPath());
  if (user.mustChangePassword && !opts?.allowPasswordChange) redirect("/change-password");
  return user;
}

/**
 * Require one of the roles. Signed-out visitors go to /login; signed-in users without the role are
 * redirected to `/hub?denied=1` (the hub shows a gentle "you don't have access" notice).
 * Prefer `can(user, permission)` checks inside pages/actions for permission-specific logic.
 */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/hub?denied=1");
  return user;
}
