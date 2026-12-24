import "server-only";
import { getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { parseSearchQuery, type SearchGroup } from "@/lib/search/types";
import { searchSite } from "@/modules/search/queries";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" };
const PER_GROUP = 4;

export type SearchResponse = { groups: SearchGroup[] };

/** Search-as-you-type for the palette. Members only; every source applies the viewer's own visibility. */
export async function GET(request: Request) {
  const viewer = await getCurrentUser();
  if (!viewer) return Response.json({ error: "Sign in again to search." }, { status: 401, headers });
  if (viewer.mustChangePassword) return Response.json({ error: "Change your temporary password first." }, { status: 403, headers });
  const query = parseSearchQuery(new URL(request.url).searchParams.get("q"));
  if (!query) return Response.json({ groups: [] } satisfies SearchResponse, { headers });
  const limit = await rateLimit(`search:${viewer.id}`, { limit: 120, windowSec: 60 });
  if (!limit.ok) {
    return Response.json({ error: "That's a lot of searches. Wait a moment and try again." }, { status: 429, headers: { ...headers, "Retry-After": String(limit.retryAfterSec) } });
  }
  return Response.json({ groups: await searchSite(viewer, query, { limit: PER_GROUP }) } satisfies SearchResponse, { headers });
}
