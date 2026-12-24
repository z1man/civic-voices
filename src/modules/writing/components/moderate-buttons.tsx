"use client";

import { EyeOff, ShieldCheck } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useServerAction } from "@/hooks/use-server-action";
import type { ContentStatus } from "@/lib/moderation/types";
import type { WritingContentType } from "../constants";
import { moderateWritingAction } from "../moderation-actions";

/**
 * Moderator tools while reading: hide what is live, or approve / restore what isn't. Goes through the shared queue,
 * so it is audited and the author is told.
 */
export function ModerateButtons({
  type,
  id,
  status,
  noun,
  version,
}: {
  type: WritingContentType;
  id: string;
  status: ContentStatus;
  noun: string;
  /** Fingerprint of the text on screen: approving never lets through an edit nobody read. */
  version: string;
}) {
  const approve = useServerAction();
  if (status === "published") {
    return (
      <ConfirmDialog
        destructive
        title={`Hide this ${noun}?`}
        description="It disappears for everyone except the person who wrote it and moderators. The decision is saved in the audit log."
        confirmLabel="Hide it"
        trigger={
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
            <EyeOff aria-hidden data-icon="inline-start" />
            Hide
          </Button>
        }
        onConfirm={() => moderateWritingAction({ type, id, status: "hidden" })}
      />
    );
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={approve.pending}
        aria-busy={approve.pending || undefined}
        onClick={() => approve.run(() => moderateWritingAction({ type, id, status: "published", version }))}
        className="border-teal/30 text-teal-ink hover:bg-teal-soft hover:text-teal-ink"
      >
        {approve.pending ? <Spinner aria-hidden data-icon="inline-start" /> : <ShieldCheck aria-hidden data-icon="inline-start" />}
        {status === "pending" ? "Approve" : "Restore"}
      </Button>
      {status === "pending" && (
        <ConfirmDialog
          destructive
          title={`Hide this ${noun}?`}
          description="It never reaches anyone. The person who wrote it sees that a moderator hid it, and can change it."
          confirmLabel="Hide it"
          trigger={
            <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
              <EyeOff aria-hidden data-icon="inline-start" />
              Hide
            </Button>
          }
          onConfirm={() => moderateWritingAction({ type, id, status: "hidden" })}
        />
      )}
    </>
  );
}
