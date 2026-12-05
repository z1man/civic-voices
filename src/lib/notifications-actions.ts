"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/actions";
import { getCurrentUser } from "@/lib/auth/session";
import { markAllRead, markRead } from "@/lib/notifications";

/** Mark every notification of the signed-in user as read (notifications bell). */
export async function markAllNotificationsReadAction(): Promise<ActionResult<{ count: number }>> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in again.");
  const count = await markAllRead(user.id);
  if (count > 0) revalidatePath("/", "layout");
  return ok({ count });
}

/** Mark one notification as read (ignored if it isn't the signed-in user's). */
export async function markNotificationReadAction(id: string): Promise<ActionResult<undefined>> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in again.");
  const parsed = z.string().min(1).max(64).safeParse(id);
  if (!parsed.success) return fail("That notification doesn't exist.");
  const changed = await markRead(user.id, parsed.data);
  if (changed) revalidatePath("/", "layout");
  return ok(undefined);
}
