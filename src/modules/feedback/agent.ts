import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { UserFacingError } from "@/lib/actions";
import type { Role } from "@/lib/auth/types";
import { checkRateLimit, clientIpFrom, isLocalIp, rateLimit, recordRateLimitHit } from "@/lib/rate-limit";
import type { FeedbackReplyView, LinkedUpdate, StaffFeedbackDetail, StaffFeedbackSummary, StaffUpdateView } from "./queries";
import { redactPagePath } from "./service";
import { feedbackNumberSchema } from "./validation";

/**
 * Token auth for the AI dev assistant's API (`/api/agent/**`). The server only knows the SHA-256 of
 * the token (`AGENT_API_TOKEN_SHA256`); without it the API answers 404 as if it didn't exist.
 * Responses never include usernames or display names: authors appear as a stable pseudonym.
 */
export const AGENT_TOKEN_HASH_ENV = "AGENT_API_TOKEN_SHA256";

const FAILURE_LIMIT = { limit: 10, windowSec: 15 * 60 };
const CALL_LIMIT = { limit: 600, windowSec: 10 * 60 };
const NO_STORE = { "Cache-Control": "no-store" };

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function agentJson(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers: { ...NO_STORE, ...headers } });
}

function configuredHash(): Buffer | null {
  const value = process.env[AGENT_TOKEN_HASH_ENV]?.trim().toLowerCase();
  return value && /^[0-9a-f]{64}$/.test(value) ? Buffer.from(value, "hex") : null;
}

/** Returns an error response, or null when the request carries the agent token. */
export async function authorizeAgentRequest(request: Request): Promise<Response | null> {
  const expected = configuredHash();
  if (!expected) return agentJson({ error: "Not found." }, 404);
  const ip = clientIpFrom(request.headers);
  const failureKey = `agent-auth:${isLocalIp(ip) ? "local" : ip}`;
  const gate = await checkRateLimit(failureKey, FAILURE_LIMIT);
  if (!gate.ok) return agentJson({ error: "Too many failed attempts. Try again later." }, 429, { "Retry-After": String(gate.retryAfterSec) });
  const token = /^Bearer\s+(\S{16,256})$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  const valid = !!token && timingSafeEqual(Buffer.from(sha256Hex(token), "hex"), expected);
  if (!valid) {
    await recordRateLimitHit(failureKey, FAILURE_LIMIT);
    return agentJson({ error: "Unauthorized." }, 401, { "WWW-Authenticate": 'Bearer realm="civic-voices-agent"' });
  }
  const calls = await rateLimit("agent-api:calls", CALL_LIMIT);
  if (!calls.ok) return agentJson({ error: "Rate limit reached. Slow down." }, 429, { "Retry-After": String(calls.retryAfterSec) });
  return null;
}

/** Stable, non-reversible pseudonym such as "member-3f9a1c". */
export function agentAlias(userId: string, role: Role): string {
  const key = process.env.BETTER_AUTH_SECRET || "civic-voices-feedback-alias";
  return `${role}-${createHmac("sha256", key).update(`feedback-alias:${userId}`).digest("hex").slice(0, 6)}`;
}

export async function readJson(request: Request, maxBytes = 64_000): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.length > maxBytes) throw new SyntaxError("Request body is too large.");
  const value: unknown = text ? JSON.parse(text) : {};
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new SyntaxError("Send a JSON object.");
  return value as Record<string, unknown>;
}

/** The `[number]` route segment as a feedback number, or null. */
export function parseFeedbackNumber(value: string): number | null {
  if (!/^\d{1,10}$/.test(value)) return null;
  const parsed = feedbackNumberSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Authorize, run, and turn expected failures (validation, bad JSON) into JSON 400 responses. */
export async function handleAgent(request: Request, task: () => Promise<Response>): Promise<Response> {
  const denied = await authorizeAgentRequest(request);
  if (denied) return denied;
  try {
    return await task();
  } catch (error) {
    if (error instanceof UserFacingError) return agentJson({ error: error.message }, 400);
    if (error instanceof SyntaxError) return agentJson({ error: error.message.startsWith("Request body") || error.message.startsWith("Send a JSON") ? error.message : "Send a valid JSON body." }, 400);
    throw error;
  }
}

type AgentAuthor = { alias: string; role: Role };

function author(summary: Pick<StaffFeedbackSummary, "author">): AgentAuthor {
  return { alias: agentAlias(summary.author.id, summary.author.role), role: summary.author.role };
}

export function toAgentSummary(item: StaffFeedbackSummary & { body?: string }) {
  return {
    number: item.number,
    kind: item.kind,
    status: item.status,
    title: item.title,
    excerpt: item.excerpt,
    // Stored paths are already redacted; this also covers rows saved before a route was added.
    pagePath: item.pagePath ? redactPagePath(item.pagePath) : null,
    flags: item.flags,
    author: author(item),
    replyCount: item.replyCount,
    needsReply: item.needsReply,
    agentReplied: item.agentReplied,
    createdAt: item.createdAt.toISOString(),
    lastActivityAt: item.lastActivityAt.toISOString(),
    teamReplyAt: item.teamReplyAt?.toISOString() ?? null,
  };
}

function toAgentReply(reply: FeedbackReplyView, itemAuthorId: string) {
  const from = reply.authorKind === "agent" ? "agent" : reply.authorKind === "staff" ? "staff" : reply.author?.id === itemAuthorId ? "author" : "member";
  return {
    id: reply.id,
    from,
    body: reply.body,
    internal: reply.internal,
    hidden: reply.hidden,
    statusTo: reply.statusTo,
    flags: reply.flags,
    createdAt: reply.createdAt.toISOString(),
  };
}

function toAgentLinkedUpdate(update: LinkedUpdate) {
  return { id: update.id, title: update.title, status: update.status, publishedAt: update.publishedAt?.toISOString() ?? null };
}

export function toAgentDetail(item: StaffFeedbackDetail) {
  return {
    ...toAgentSummary(item),
    body: item.body,
    context: item.context,
    replies: item.replies.map((reply) => toAgentReply(reply, item.author.id)),
    updates: item.updates.map(toAgentLinkedUpdate),
  };
}

export function toAgentUpdate(update: StaffUpdateView) {
  return {
    id: update.id,
    title: update.title,
    body: update.body,
    kind: update.kind,
    status: update.status,
    authorKind: update.authorKind,
    publishedAt: update.publishedAt?.toISOString() ?? null,
    createdAt: update.createdAt.toISOString(),
    items: update.items.map(({ number, title, status }) => ({ number, title, status })),
  };
}
