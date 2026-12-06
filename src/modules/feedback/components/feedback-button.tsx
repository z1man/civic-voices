"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, MessageSquareHeart } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FeedbackForm } from "./feedback-form";

function cleanPath(pathname: string | null): string | null {
  return pathname && pathname.startsWith("/") && !pathname.startsWith("/feedback") ? pathname : null;
}

/** Topbar entry point: opens the feedback form about the page the member is on. */
export function FeedbackButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const close = useCallback(() => setOpen(false), []);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSent(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="Send feedback" className="gap-1.5 text-muted-foreground hover:text-foreground">
          <MessageSquareHeart aria-hidden />
          <span className="hidden md:inline">Feedback</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        {sent ? (
          <div className="grid justify-items-center gap-4 py-4 text-center">
            <Emoji name="sparkling-heart" size={64} decorative />
            <DialogHeader className="items-center text-center">
              <DialogTitle className="font-display text-2xl font-semibold">Thank you!</DialogTitle>
              <DialogDescription className="max-w-sm">
                Your feedback is <span className="font-semibold text-foreground">#{sent}</span>. You&apos;ll get a notification when the team
                replies, and you can follow along in My feedback.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="ghost" size="lg" onClick={close}>Close</Button>
              <Button asChild size="lg">
                <Link href={`/feedback/${sent}`} onClick={close}>
                  View conversation
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl font-semibold">Send feedback</DialogTitle>
              <DialogDescription>Something broken, confusing, or missing? Tell the team. Every message gets read.</DialogDescription>
            </DialogHeader>
            <FeedbackForm pagePath={cleanPath(pathname)} onSuccess={setSent} onCancel={close} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
