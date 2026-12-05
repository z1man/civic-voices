import "server-only";
import { and, desc, eq, lt, type SQL } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { auditLog, user } from "@/db/schema";

export type AuditTarget = {
  targetType?: string;
  targetId?: string;
  /** Small JSON details. Never include passwords, tokens or emails. */
  meta?: Record<string, unknown>;
};

/**
 * Record an admin/moderation action. Call from services/actions after the change succeeds
 * (inside the same transaction when you have one: pass `{ db: tx }`).
 *
 * @param actorId the acting user (null for system/seed actions)
 * @param action dotted verb, e.g. "user.role_changed", "invite.created", "content.status_changed"
 */
export async function audit(
  actorId: string | null,
  action: string,
  target: AuditTarget = {},
  opts: { db?: Database } = {},
): Promise<void> {
  const database = opts.db ?? defaultDb;
  await database.insert(auditLog).values({
    actorId,
    action,
    targetType: target.targetType ?? null,
    targetId: target.targetId ?? null,
    meta: target.meta ?? null,
  });
}

export type AuditEntry = {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  meta: Record<string, unknown> | null;
  createdAt: Date;
  actor: { id: string; username: string; displayName: string } | null;
};

/**
 * Newest-first audit entries for the admin audit page. Paginate with `before` (the `createdAt` of
 * the last row you showed). **Callers must authorize** (`can(user, "audit.view")`).
 */
export async function listAuditLog(
  filters: { limit?: number; before?: Date; actorId?: string; action?: string; targetType?: string; targetId?: string } = {},
  opts: { db?: Database } = {},
): Promise<AuditEntry[]> {
  const database = opts.db ?? defaultDb;
  const conditions: SQL[] = [];
  if (filters.before) conditions.push(lt(auditLog.createdAt, filters.before));
  if (filters.actorId) conditions.push(eq(auditLog.actorId, filters.actorId));
  if (filters.action) conditions.push(eq(auditLog.action, filters.action));
  if (filters.targetType) conditions.push(eq(auditLog.targetType, filters.targetType));
  if (filters.targetId) conditions.push(eq(auditLog.targetId, filters.targetId));
  const rows = await database
    .select({
      id: auditLog.id,
      action: auditLog.action,
      targetType: auditLog.targetType,
      targetId: auditLog.targetId,
      meta: auditLog.meta,
      createdAt: auditLog.createdAt,
      actorId: user.id,
      actorUsername: user.username,
      actorName: user.name,
    })
    .from(auditLog)
    .leftJoin(user, eq(user.id, auditLog.actorId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(auditLog.createdAt))
    .limit(Math.min(Math.max(filters.limit ?? 50, 1), 200));
  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    meta: row.meta,
    createdAt: row.createdAt,
    actor: row.actorId ? { id: row.actorId, username: row.actorUsername ?? "", displayName: row.actorName ?? "" } : null,
  }));
}
