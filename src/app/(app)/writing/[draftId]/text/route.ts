import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { UserFacingError } from "@/lib/actions";
import { rateLimit } from "@/lib/rate-limit";
import { DraftFinishedError, DraftMissingError, saveDraft, StaleDraftError } from "@/modules/writing/mutations";
import { getDraftSnapshot, getMyVersion } from "@/modules/writing/queries";
import { parseVersionNumber } from "@/modules/writing/service";

/**
 * The working text of one draft, for its writer only: `GET` reads it (or `?version=3`), `PUT` autosaves it.
 *
 * Autosave is a route handler, not a Server Action, on purpose: it must be able to finish while the page is closing
 * (`keepalive`), must never re-render or redirect the page someone is typing in, and tells the editor exactly what
 * happened (401 signed out, 404 deleted, 409 newer text elsewhere, 423 finished, 429 too fast).
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });

const SIGNED_OUT = "You're signed out, so new changes can't be saved.";
const MISSING = "This piece isn't available any more. It may have been deleted.";

/** Far more than the longest piece needs (20,000 characters, escaped). */
const MAX_BYTES = 250_000;

/** Browsers set this header themselves, and a page can't change it. */
function crossSite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  return site !== null && site !== "same-origin";
}

export async function GET(request: Request, { params }: RouteContext<"/writing/[draftId]/text">) {
  const user = await getCurrentUser();
  if (!user) return json({ error: SIGNED_OUT }, 401);
  const { draftId } = await params;
  const requested = new URL(request.url).searchParams.get("version");
  if (requested === null) {
    const snapshot = await getDraftSnapshot(user, draftId);
    return snapshot ? json({ snapshot }) : json({ error: MISSING }, 404);
  }
  const number = parseVersionNumber(requested);
  const version = number === null ? null : await getMyVersion(user, draftId, number);
  return version ? json({ version }) : json({ error: "That version isn't available any more." }, 404);
}

export async function PUT(request: Request, { params }: RouteContext<"/writing/[draftId]/text">) {
  if (crossSite(request)) return json({ error: "Not allowed." }, 403);
  const user = await getCurrentUser();
  if (!user) return json({ error: SIGNED_OUT }, 401);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return json({ error: "This piece is too long to save." }, 413);
  const { draftId } = await params;
  const rate = await rateLimit(`writing:autosave:${user.id}`, { limit: 400, windowSec: 600 });
  if (!rate.ok) return json({ error: "Saving very often. It will catch up in a moment." }, 429, { "Retry-After": String(rate.retryAfterSec) });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "The text didn't arrive in one piece." }, 400);
  }
  try {
    const snapshot = await saveDraft(user, { ...(body as Record<string, unknown> | null), id: draftId });
    return json({ snapshot: { revision: snapshot.revision, wordCount: snapshot.wordCount, savedAt: snapshot.savedAt } });
  } catch (error) {
    if (error instanceof StaleDraftError) return json({ error: error.message, current: error.current }, 409);
    if (error instanceof DraftMissingError) return json({ error: MISSING }, 404);
    if (error instanceof DraftFinishedError) return json({ error: error.message }, 423);
    if (error instanceof UserFacingError) return json({ error: error.message }, 422);
    throw error;
  }
}
