import "server-only";
import { revalidatePath } from "next/cache";
import { readerHref } from "./service";

/** Refresh every page that lists Writing Lab work, plus the pages of one piece. */
export function revalidateWriting(draftId?: string | null): void {
  for (const path of ["/writing", "/writing/prompts", "/writing/review", "/hub", "/admin", "/admin/moderation"]) revalidatePath(path);
  if (!draftId) return;
  revalidatePath(`/writing/${draftId}`);
  revalidatePath(readerHref(draftId));
}
