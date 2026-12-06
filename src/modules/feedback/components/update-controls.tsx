"use client";

import { useRouter } from "next/navigation";
import { Rocket, Trash2, Undo2 } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { deleteUpdateAction, publishUpdateAction, unpublishUpdateAction } from "../actions";

/** Publish / unpublish / delete for one update post (admin). */
export function UpdateControls({ id, status, linkedCount, afterDelete }: {
  id: string;
  status: "draft" | "published";
  linkedCount: number;
  /** Where to go after deleting (default: stay and refresh). */
  afterDelete?: string;
}) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "draft" ? (
        <ConfirmDialog
          emoji="megaphone"
          title="Publish this update?"
          description={
            linkedCount > 0
              ? `Every signed-in member can read it, and the ${linkedCount === 1 ? "member" : `${linkedCount} members`} whose feedback it links will get a notification.`
              : "Every signed-in member will be able to read it on the What's new page."
          }
          confirmLabel="Publish"
          trigger={
            <Button size="sm">
              <Rocket aria-hidden data-icon="inline-start" />
              Publish
            </Button>
          }
          onConfirm={() => publishUpdateAction(id)}
        />
      ) : (
        <ConfirmDialog
          title="Move back to drafts?"
          description="Members won't see it until you publish it again. Nobody is notified twice."
          confirmLabel="Unpublish"
          trigger={
            <Button size="sm" variant="outline">
              <Undo2 aria-hidden data-icon="inline-start" />
              Unpublish
            </Button>
          }
          onConfirm={() => unpublishUpdateAction(id)}
        />
      )}
      <ConfirmDialog
        destructive
        title="Delete this update?"
        description="The post is removed for everyone. Linked feedback is not affected."
        confirmLabel="Delete update"
        trigger={
          <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
            <Trash2 aria-hidden data-icon="inline-start" />
            Delete
          </Button>
        }
        onConfirm={async () => {
          const result = await deleteUpdateAction(id);
          if (result.ok && afterDelete) router.push(afterDelete);
          return result;
        }}
      />
    </div>
  );
}
