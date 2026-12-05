import { getAuth } from "@/lib/auth/auth";

/**
 * Better Auth HTTP endpoints. Only a minimal allow-list is exposed: the app reads sessions on the
 * server (`@/lib/auth/session`) and its forms use Server Actions (`@/lib/auth/actions`), so sign-up,
 * sign-in, profile/email changes, admin endpoints, impersonation, etc. are never reachable over HTTP.
 * (Keeping `/get-session` closed also keeps the placeholder email out of client responses.)
 */
const ALLOWED_PATHS = new Set(["/sign-out", "/ok", "/error"]);

function isAllowed(request: Request): boolean {
  const { pathname } = new URL(request.url);
  const path = pathname.replace(/^\/api\/auth/, "").replace(/\/+$/, "") || "/";
  return ALLOWED_PATHS.has(path);
}

function handle(request: Request): Promise<Response> | Response {
  if (!isAllowed(request)) return Response.json({ message: "Not found" }, { status: 404 });
  return getAuth().handler(request);
}

export async function GET(request: Request): Promise<Response> {
  return handle(request);
}

export async function POST(request: Request): Promise<Response> {
  return handle(request);
}
