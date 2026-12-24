import "server-only";
import { revalidatePath } from "next/cache";

/** Refresh every page that shows this module's data, for teachers and for students, after a change. */
export function revalidateClasses(): void {
  for (const path of ["/admin", "/admin/classes", "/classes", "/hub", "/hub/calendar"]) revalidatePath(path);
  revalidatePath("/admin/classes/[classId]", "layout");
  revalidatePath("/classes/[classId]", "layout");
}
