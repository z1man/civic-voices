import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { getEventConsole } from "./staff-queries";

/** The event for the signed-in organizer, or the not-found page. Once per request: layout, page and title share it. */
export const organizerPage = cache(async (eventId: string) => {
  const viewer = await requireUser();
  const data = can(viewer, "events.manage") ? await getEventConsole(viewer, eventId) : null;
  if (!data) notFound();
  return { viewer, ...data };
});