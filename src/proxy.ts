import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { SIGNED_OUT_MESSAGE } from "@/lib/signed-out";

/**
 * Proxy (Next 16's middleware):
 * 1. Passes the current path to Server Components as request headers (`x-pathname`, `x-search`) so
 *    `requireUser()` can build `/login?next=…`.
 * 2. Optimistically redirects visitors WITHOUT a session cookie away from members-only areas.
 *    This is only a fast path — every page/action still authorizes itself with `requireUser()` /
 *    `can()` (a stale cookie passes here but fails there).
 * 3. A page that was already open when its session ended still calls Server Actions. A redirect would reach it as an
 *    error, so it gets the reason instead (`noAnswerMessage` in `@/lib/actions` shows it).
 */
const PROTECTED_PREFIXES = [
  "/hub",
  "/search",
  "/announcements",
  "/classes",
  "/learn",
  "/practice",
  "/live",
  "/speech",
  "/writing",
  "/forum",
  "/qa",
  "/resources",
  "/yearbook",
  "/meetings",
  "/volunteer",
  "/farm",
  "/kitchen",
  "/arcade",
  "/feedback",
  "/studio",
  "/u",
  "/admin",
  "/change-password",
];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isProtected(pathname) && !getSessionCookie(request)) {
    if (request.headers.has("next-action")) {
      // Next only passes the text on when the type is exactly this one.
      return new NextResponse(SIGNED_OUT_MESSAGE, { status: 401, headers: { "content-type": "text/plain" } });
    }
    const login = new URL("/login", request.url);
    login.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(login);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  requestHeaders.set("x-search", search);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    // Everything except API routes, Next internals and static files (anything with a file extension).
    "/((?!api/|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|.*\\.[a-zA-Z0-9]{2,5}$).*)",
  ],
};
