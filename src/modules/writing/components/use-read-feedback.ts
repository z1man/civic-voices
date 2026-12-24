"use client";

import { useEffect, useState } from "react";
import { markFeedbackSeenAction } from "../actions";
import type { MyDraft } from "../queries";
import { noteChange } from "./use-draft-autosave";

/**
 * New feedback counts as read once it is on screen (`shown`). Its "New" label stays until the next visit. Returns how
 * many pieces of feedback the writer hasn't opened yet.
 */
export function useReadFeedback({ id, reviews }: Pick<MyDraft, "id" | "reviews">, shown: boolean): number {
  const [read, setRead] = useState<readonly string[]>([]);
  const unread = reviews.filter((review) => review.isNew && !read.includes(review.id)).map((review) => review.id);
  if (shown && unread.length > 0) setRead([...read, ...unread]);
  useEffect(() => {
    if (read.length === 0) return;
    noteChange();
    void markFeedbackSeenAction(id);
  }, [read, id]);
  return unread.length;
}
