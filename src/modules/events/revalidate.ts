import "server-only";
import { revalidatePath } from "next/cache";
import { memberHref, publicHref } from "./service";

const MEMBER_PATHS = ["/hub/events", "/hub/events/ideas", "/hub/events/check-in", "/hub/calendar", "/hub", "/admin"];
const PUBLIC_PATHS = ["/events", "/", "/calendar.ics", "/sitemap.xml"];

/** Refresh the member, organizer and public pages that show event data after a change. */
export function revalidateEvents(slug?: string): void {
  for (const path of [...MEMBER_PATHS, ...PUBLIC_PATHS]) revalidatePath(path);
  revalidatePath("/admin/events", "layout");
  if (slug) {
    revalidatePath(memberHref(slug));
    revalidatePath(publicHref(slug));
  }
}
