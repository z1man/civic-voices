import type { NextRequest, NextResponse } from "next/server";

/** People stay signed in for 30 days after their last visit. */
export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30;

/** Better Auth's name for it, with the prefix that https sites use. */
const NAMES = ["__Secure-better-auth.session_token", "better-auth.session_token"];

/**
 * Starts the 30 days of the browser's cookie again. When a page loads, Better Auth does that for the session in the database
 * only, because a Server Component can't send a cookie. Without this, everyone has to sign in again 30 days after they did.
 */
export function keepSignedIn(request: NextRequest, response: NextResponse): void {
  const cookie = NAMES.map((name) => request.cookies.get(name)).find((found) => found?.value);
  if (!cookie) return;
  response.cookies.set({ ...cookie, maxAge: SESSION_MAX_AGE_SEC, secure: cookie.name.startsWith("__Secure-"), sameSite: "lax", path: "/", httpOnly: true });
}
