import "server-only";
import { revalidatePath } from "next/cache";

/** Refresh the member and advisor volunteer pages (plus the hub and admin overview widgets) after a change. */
export function revalidateVolunteer(): void {
  for (const path of ["/volunteer", "/volunteer/hours", "/volunteer/summary", "/hub", "/admin", "/admin/volunteer", "/admin/volunteer/opportunities"]) {
    revalidatePath(path);
  }
  revalidatePath("/volunteer/[id]", "page");
  revalidatePath("/admin/volunteer/opportunities/[id]", "page");
}
