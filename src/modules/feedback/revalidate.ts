import "server-only";
import { revalidatePath } from "next/cache";

/** Refresh the member and admin feedback pages after a change. */
export function revalidateFeedback(number?: number): void {
  for (const path of ["/feedback", "/feedback/updates", "/admin", "/admin/feedback", "/admin/feedback/updates"]) revalidatePath(path);
  if (number) {
    revalidatePath(`/feedback/${number}`);
    revalidatePath(`/admin/feedback/${number}`);
  }
}
