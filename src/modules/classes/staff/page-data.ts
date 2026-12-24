import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { getClassAccess } from "../access";
import { idSchema } from "./validation";

/** Ids in the address that can't exist are "not found" before they reach the database. */
export function isId(value: string): boolean {
  return idSchema.safeParse(value).success;
}

/** The class for the signed-in teacher, or the not-found page. Once per request: layout, page and title share it. */
export const managedClass = cache(async (classId: string) => {
  const viewer = await requireUser();
  const access = can(viewer, "classes.manage") && isId(classId) ? await getClassAccess(viewer, classId) : null;
  if (!access?.canManage) notFound();
  return { viewer, klass: access.klass, readOnly: access.klass.status === "archived" };
});
