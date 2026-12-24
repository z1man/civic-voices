import "server-only";
import { revalidatePath } from "next/cache";

/** Refresh the pages that show a student's place in a class: theirs, and the teachers' console. */
export function revalidateStudentClass(): void {
  for (const path of ["/classes", "/hub", "/hub/calendar", "/admin/classes"]) revalidatePath(path);
  revalidatePath("/classes/[classId]", "layout");
  revalidatePath("/admin/classes/[classId]", "layout");
}
