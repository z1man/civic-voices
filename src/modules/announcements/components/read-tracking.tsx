"use client";

import { startTransition, useEffect, useRef } from "react";
import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useServerAction } from "@/hooks/use-server-action";
import { markAllAnnouncementsReadAction, markAnnouncementReadAction } from "../actions";

/**
 * Records that the member opened this announcement. It runs once the page is on screen, so prefetching a link
 * never counts as reading. The action refreshes the unread dots on the pages behind this one.
 */
export function MarkRead({ id }: { id: string }) {
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (sent.current === id) return;
    sent.current = id;
    startTransition(async () => {
      try {
        await markAnnouncementReadAction(id);
      } catch {
        // Offline or signed out: it simply stays unread.
      }
    });
  }, [id]);
  return null;
}

export function MarkAllReadButton() {
  const { pending, run } = useServerAction<{ marked: number }>();
  return (
    <Button
      type="button"
      variant="outline"
      disabled={pending}
      aria-busy={pending || undefined}
      // The button goes away with the last unread dot, so hand the focus back to the page.
      onClick={() => run(() => markAllAnnouncementsReadAction(), { onSuccess: () => document.getElementById("main-content")?.focus() })}
    >
      {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <CheckCheck aria-hidden data-icon="inline-start" />}
      Mark all as read
    </Button>
  );
}
