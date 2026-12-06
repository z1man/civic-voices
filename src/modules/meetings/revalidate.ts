import "server-only";
import { revalidatePath } from "next/cache";

/** Refresh the member, staff and dashboard pages that show meeting data after a change. */
export function revalidateMeetings(date?: string): void {
  for (const path of ["/meetings", "/meetings/check-in", "/admin/meetings", "/hub", "/admin"]) revalidatePath(path);
  if (date) {
    revalidatePath(`/meetings/${date}`);
    revalidatePath(`/admin/meetings/${date}`);
  }
}
