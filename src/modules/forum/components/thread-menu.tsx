"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, Ellipsis, Eye, EyeOff, Lock, LockOpen, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ContentStatus } from "@/lib/moderation/types";
import { deleteThreadAction, moderateForumItemAction, setThreadLockedAction, setThreadPinnedAction } from "../actions";
import { FORUM_THREAD_TYPE } from "../constants";
import { categoryHref } from "../service";
import { ConfirmAction } from "./confirm-action";
import { useForumAction } from "./use-forum-action";

export type ThreadMenuProps = {
  threadId: string;
  title: string;
  categorySlug: string;
  status: ContentStatus;
  pinned: boolean;
  locked: boolean;
  /** Published replies from classmates (deleting keeps them under a placeholder). */
  replyCount: number;
  canEdit: boolean;
  canDelete: boolean;
  /** Moderator tools — never for a student leader's own thread. */
  canModerate: boolean;
  /** `contentVersion` of the text on screen, so approving never publishes an edit nobody read. */
  version?: string;
};

type Dialog = "delete" | "hide" | null;

/** "More actions" for a discussion: edit/delete for its author, pin/lock/hide/approve for moderators. */
export function ThreadMenu(props: ThreadMenuProps) {
  const { threadId, title, status, pinned, locked, canEdit, canDelete, canModerate, version } = props;
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const { pending, run } = useForumAction();
  if (!canEdit && !canDelete && !canModerate) return null;

  const moderate = (next: ContentStatus, note?: string) =>
    run(() => moderateForumItemAction({ type: FORUM_THREAD_TYPE, id: threadId, status: next, note: note || undefined, version }), {
      onSuccess: () => setDialog(null),
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={triggerRef}
            type="button"
            variant="ghost"
            size="icon"
            className="size-10 text-muted-foreground sm:size-8"
            aria-label="More actions for this discussion"
            aria-busy={pending || undefined}
          >
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-56"
          onCloseAutoFocus={(event) => {
            if (dialog) event.preventDefault();
          }}
        >
          {(canEdit || canDelete) && (
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">Your discussion</DropdownMenuLabel>
              {canEdit && (
                <DropdownMenuItem asChild>
                  <Link href={`/forum/t/${threadId}/edit`}>
                    <Pencil aria-hidden />
                    Edit discussion
                  </Link>
                </DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}>
                  <Trash2 aria-hidden />
                  Delete discussion
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          )}
          {(canEdit || canDelete) && canModerate && <DropdownMenuSeparator />}
          {canModerate && (
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">Moderation</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => run(() => setThreadPinnedAction({ id: threadId, pinned: !pinned }))}>
                {pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
                {pinned ? "Unpin" : "Pin to top"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => run(() => setThreadLockedAction({ id: threadId, locked: !locked }))}>
                {locked ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
                {locked ? "Unlock replies" : "Lock replies"}
              </DropdownMenuItem>
              {status === "pending" && (
                <DropdownMenuItem onSelect={() => moderate("published")}>
                  <CircleCheck aria-hidden />
                  Approve
                </DropdownMenuItem>
              )}
              {(status === "hidden" || status === "rejected") && (
                <DropdownMenuItem onSelect={() => moderate("published")}>
                  <Eye aria-hidden />
                  Restore for members
                </DropdownMenuItem>
              )}
              {(status === "published" || status === "pending") && (
                <DropdownMenuItem variant="destructive" onSelect={() => setDialog("hide")}>
                  <EyeOff aria-hidden />
                  Hide from members
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmAction
        open={dialog === "delete"}
        onOpenChange={(open) => setDialog(open ? "delete" : null)}
        title="Delete this discussion?"
        description={
          props.replyCount > 0
            ? "Your title and post will be removed. Classmates' replies stay, under a “Removed by the author” note."
            : "Your discussion will be deleted for everyone. This can't be undone."
        }
        confirmLabel="Delete discussion"
        destructive
        pending={pending}
        returnFocusRef={triggerRef}
        onConfirm={() =>
          run(() => deleteThreadAction(threadId), {
            onSuccess: (result) => {
              setDialog(null);
              if (result.removal === "deleted") router.push(result.categorySlug ? categoryHref(result.categorySlug) : "/forum");
            },
          })
        }
      />
      <ConfirmAction
        open={dialog === "hide"}
        onOpenChange={(open) => setDialog(open ? "hide" : null)}
        title="Hide this discussion from members?"
        description={
          <>
            <span className="font-medium text-foreground">“{title}”</span> disappears for everyone except moderators and its
            author. You can restore it later.
          </>
        }
        confirmLabel="Hide discussion"
        destructive
        pending={pending}
        note={{ label: "Note for moderators", placeholder: "e.g. Shares a phone number" }}
        returnFocusRef={triggerRef}
        onConfirm={(note) => moderate("hidden", note)}
      />
    </>
  );
}
