import "server-only";
import { revalidatePath } from "next/cache";

/** Refresh the library, the hub widget and every staff screen (lists, queue, counts) after a change. */
export function revalidateLibrary(): void {
  revalidatePath("/resources", "layout");
  revalidatePath("/hub");
  revalidatePath("/admin", "layout");
}
