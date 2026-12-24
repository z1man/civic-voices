"use client";

import { useTransition } from "react";
import { EyeOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { tryAction } from "@/lib/actions";
import type { ContentStatus } from "@/lib/moderation/types";
import type { QaContentType } from "../constants";
import { moderateQaAction } from "../moderation-actions";

/**
 * Inline moderator tools: Hide a published item, or Approve / Restore one that isn't. Decisions go
 * through the shared moderation queue (audited; the author is notified).
 */
export function ModerateButtons({ type, id, status, noun, version }: {
  type: QaContentType;
  id: string;
  status: ContentStatus;
  noun: string;
  /** `contentVersion` of the text on screen, so approving never publishes an edit nobody read. */
  version: string;
}) {
  const [pending, startTransition] = useTransition();

  if (status === "published") {
    return (
      <ConfirmDialog
        destructive
        title={`Hide this ${noun}?`}
        description="Members won't see it anymore. The author keeps seeing it with a “Hidden” badge, and the decision is saved in the audit log."
        confirmLabel={`Hide ${noun}`}
        trigger={
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
            <EyeOff aria-hidden data-icon="inline-start" />
            Hide
          </Button>
        }
        onConfirm={() => moderateQaAction({ type, id, status: "hidden" })}
      />
    );
  }

  function publish() {
    if (pending) return;
    startTransition(async () => {
      const result = await tryAction(moderateQaAction({ type, id, status: "published", version }));
      if (result.ok) toast.success(result.message ?? "Published.");
      else toast.error(result.error);
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={publish}
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
      className="border-teal/30 text-teal-ink hover:bg-teal-soft hover:text-teal-ink"
    >
      {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <ShieldCheck aria-hidden data-icon="inline-start" />}
      {status === "pending" ? "Approve" : "Restore"}
    </Button>
  );
}
