import "server-only";
import { and, count, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { notifications, user } from "@/db/schema";
import type { Role } from "@/lib/auth/types";

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string | null;
  emoji: string | null;
  readAt: Date | null;
  createdAt: Date;
};

export type NewNotification = {
  /** Machine-readable kind, e.g. "badge", "level_up", "reply", "report", "consent". */
  type: string;
  title: string;
  body?: string;
  /** Relative in-app link, e.g. "/forum/t/123". Absolute URLs are dropped. */
  href?: string;
  /** Fluent emoji key (see `@/lib/emoji`). */
  emoji?: string;
};

type DbOpts = { db?: Database };

function toRow(userId: string, n: NewNotification) {
  const href = n.href && n.href.startsWith("/") && !n.href.startsWith("//") ? n.href : null;
  return {
    userId,
    type: n.type.slice(0, 64),
    title: n.title.slice(0, 200),
    body: n.body?.slice(0, 1000) ?? null,
    href,
    emoji: n.emoji ?? null,
  };
}

/** Send an in-app notification to one user. */
export async function notify(userId: string, n: NewNotification, opts: DbOpts = {}): Promise<void> {
  const database = opts.db ?? defaultDb;
  await database.insert(notifications).values(toRow(userId, n));
}

/** Send the same notification to several users (duplicates ignored). Returns how many were sent. */
export async function notifyMany(userIds: readonly string[], n: NewNotification, opts: DbOpts = {}): Promise<number> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return 0;
  const database = opts.db ?? defaultDb;
  await database.insert(notifications).values(unique.map((id) => toRow(id, n)));
  return unique.length;
}

/**
 * Notify every non-banned user with one of `roles` (e.g. moderators: `rolesWith("content.moderate")`).
 * Optionally skip one user (usually the actor). Returns how many were notified.
 */
export async function notifyRoles(
  roles: readonly Role[],
  n: NewNotification,
  opts: DbOpts & { exceptUserId?: string } = {},
): Promise<number> {
  if (roles.length === 0) return 0;
  const database = opts.db ?? defaultDb;
  const recipients = await database
    .select({ id: user.id })
    .from(user)
    .where(and(inArray(user.role, [...roles]), eq(user.banned, false)));
  return notifyMany(
    recipients.map((r) => r.id).filter((id) => id !== opts.exceptUserId),
    n,
    { db: database },
  );
}

/** Newest-first notifications for the bell / notifications page. */
export async function listNotifications(
  userId: string,
  opts?: { limit?: number; unreadOnly?: boolean; before?: Date; db?: Database },
): Promise<NotificationItem[]> {
  const database = opts?.db ?? defaultDb;
  const conditions = [eq(notifications.userId, userId)];
  if (opts?.unreadOnly) conditions.push(isNull(notifications.readAt));
  if (opts?.before) conditions.push(lt(notifications.createdAt, opts.before));
  return database
    .select({
      id: notifications.id,
      type: notifications.type,
      title: notifications.title,
      body: notifications.body,
      href: notifications.href,
      emoji: notifications.emoji,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(and(...conditions))
    .orderBy(desc(notifications.createdAt))
    .limit(Math.min(Math.max(opts?.limit ?? 20, 1), 100));
}

export async function getUnreadCount(userId: string, opts: DbOpts = {}): Promise<number> {
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({ value: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return Number(row?.value ?? 0);
}

/** Mark one notification read — only if it belongs to `userId`. Returns false if not found. */
export async function markRead(userId: string, notificationId: string, opts: DbOpts = {}): Promise<boolean> {
  const database = opts.db ?? defaultDb;
  const updated = await database
    .update(notifications)
    .set({ readAt: sql`coalesce(${notifications.readAt}, now())` })
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
    .returning({ id: notifications.id });
  return updated.length > 0;
}

/** Mark all of a user's notifications read. Returns how many changed. */
export async function markAllRead(userId: string, opts: DbOpts = {}): Promise<number> {
  const database = opts.db ?? defaultDb;
  const updated = await database
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)))
    .returning({ id: notifications.id });
  return updated.length;
}
