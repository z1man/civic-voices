"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Ellipsis, Eye, EyeOff, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { ReportButton } from "@/components/shared/report-button";
import { useUnsavedText } from "@/components/shared/unsaved-guard";
import { UserAvatar } from "@/components/shared/user-avatar";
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
import { Spinner } from "@/components/ui/spinner";
import { tryAction } from "@/lib/actions";
import type { AvatarConfig, Role } from "@/lib/auth/types";
import type { ContentStatus } from "@/lib/moderation/types";
import {
  createReplyAction,
  deleteReplyAction,
  moderateForumItemAction,
  updateReplyAction,
  type ReplyActionState,
} from "../actions";
import { FORUM_POST_TYPE, REPLY_BODY_MAX, type ReactionKey } from "../constants";
import { replyHref } from "../service";
import { ConfirmAction } from "./confirm-action";
import { ReactionBar } from "./reaction-bar";
import { useForumAction } from "./use-forum-action";

const INVALID = '[aria-invalid="true"]';

// ---------------------------------------------------------------------------------------------
// New reply
// ---------------------------------------------------------------------------------------------

/** The reply composer at the bottom of a thread. Clears itself and jumps to the new reply on success. */
export function ReplyForm({
  threadId,
  viewer,
  reviewed,
}: {
  threadId: string;
  viewer: { displayName: string; avatar: AvatarConfig; role: Role };
  /** Pre-moderation applies to this member: say so before they post. */
  reviewed: boolean;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [body, setBody] = useState("");
  const [result, setResult] = useState<ReplyActionState>(null);
  useUnsavedText(formRef, result);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (result && !result.ok) formRef.current?.querySelector<HTMLElement>(INVALID)?.focus();
  }, [result]);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const next = await tryAction(createReplyAction(null, formData));
      setResult(next);
      if (next?.ok) {
        setBody("");
        toast.success(next.message ?? "Reply posted.");
        router.push(replyHref(threadId, next.data.id));
      }
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="flex gap-3 rounded-2xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:gap-4 sm:p-5"
    >
      <UserAvatar avatar={viewer.avatar} role={viewer.role} size="md" className="mt-1 hidden sm:inline-flex" />
      <div className="grid min-w-0 flex-1 gap-3">
        <input type="hidden" name="threadId" value={threadId} />
        <FormMessage result={result && !result.ok ? result : null} />
        <MarkdownEditor
          name="body"
          label="Your reply"
          value={body}
          onValueChange={setBody}
          maxLength={REPLY_BODY_MAX}
          rows={4}
          required
          disabled={pending}
          error={getFieldError(result, "body")}
          placeholder="Add something kind and useful — a thought, a question, or an idea to try…"
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <ShieldCheck aria-hidden className="mt-px size-3.5 shrink-0" />
            {reviewed
              ? "A moderator reviews replies before classmates see them."
              : "Replies show up right away. Anything the safety filter flags waits for a moderator."}
          </p>
          <Button type="submit" size="lg" disabled={pending || !body.trim()} aria-busy={pending || undefined} className="sm:shrink-0">
            {pending && <Spinner data-icon="inline-start" aria-hidden />}
            {pending ? "Posting…" : "Post reply"}
          </Button>
        </div>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------
// One reply: body / inline edit, reactions, report and the actions menu
// ---------------------------------------------------------------------------------------------

export type ReplyFrameProps = {
  replyId: string;
  status: ContentStatus;
  authorName: string;
  isOwn: boolean;
  /** Raw Markdown for editing — only passed to the reply's author. */
  editableBody?: string;
  canEdit: boolean;
  canDelete: boolean;
  canModerate: boolean;
  /** `contentVersion` of the reply on screen (moderators only). */
  version?: string;
  reactions: { counts: Record<ReactionKey, number>; mine: ReactionKey[]; interactive: boolean };
  /** The server-rendered Markdown body. */
  children: React.ReactNode;
};

export function ReplyFrame({
  replyId,
  status,
  authorName,
  isOwn,
  editableBody,
  canEdit,
  canDelete,
  canModerate,
  version,
  reactions,
  children,
}: ReplyFrameProps) {
  const [editing, setEditing] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  const finishEditing = () => {
    setEditing(false);
    requestAnimationFrame(() => menuRef.current?.focus());
  };

  return (
    <>
      {editing && editableBody !== undefined ? (
        <ReplyEditForm replyId={replyId} initial={editableBody} onDone={finishEditing} />
      ) : (
        <div className="mt-3">{children}</div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <ReactionBar
          targetType="post"
          targetId={replyId}
          counts={reactions.counts}
          mine={reactions.mine}
          interactive={reactions.interactive}
          noun={`${authorName}'s reply`}
        />
        <div className="ml-auto flex items-center gap-0.5">
          {!isOwn && <ReportButton targetType={FORUM_POST_TYPE} targetId={replyId} noun="reply" iconOnly className="size-10 sm:size-8" />}
          <ReplyMenu
            replyId={replyId}
            status={status}
            canEdit={canEdit && editableBody !== undefined && !editing}
            canDelete={canDelete}
            canModerate={canModerate}
            version={version}
            onEdit={() => setEditing(true)}
            triggerRef={menuRef}
          />
        </div>
      </div>
    </>
  );
}

function ReplyEditForm({ replyId, initial, onDone }: { replyId: string; initial: string; onDone: () => void }) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [body, setBody] = useState(initial);
  const [result, setResult] = useState<ReplyActionState>(null);
  useUnsavedText(formRef, result);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (result && !result.ok) formRef.current?.querySelector<HTMLElement>(INVALID)?.focus();
  }, [result]);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const next = await tryAction(updateReplyAction(null, formData));
      setResult(next);
      if (next?.ok) {
        toast.success(next.message ?? "Reply updated.");
        onDone();
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} aria-labelledby={`${id}-label`} className="mt-3 grid gap-3">
      <span id={`${id}-label`} className="sr-only">
        Edit your reply
      </span>
      <input type="hidden" name="id" value={replyId} />
      <FormMessage result={result && !result.ok ? result : null} />
      <MarkdownEditor
        name="body"
        aria-label="Edit your reply"
        value={body}
        onValueChange={setBody}
        maxLength={REPLY_BODY_MAX}
        rows={4}
        required
        autoFocus
        disabled={pending}
        error={getFieldError(result, "body")}
        helperText="Edits are checked by the safety filter again."
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !body.trim()} aria-busy={pending || undefined}>
          {pending && <Spinner data-icon="inline-start" aria-hidden />}
          Save reply
        </Button>
      </div>
    </form>
  );
}

type Dialog = "delete" | "hide" | null;

function ReplyMenu({
  replyId,
  status,
  canEdit,
  canDelete,
  canModerate,
  version,
  onEdit,
  triggerRef,
}: {
  replyId: string;
  status: ContentStatus;
  canEdit: boolean;
  canDelete: boolean;
  canModerate: boolean;
  version?: string;
  onEdit: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const { pending, run } = useForumAction();
  if (!canEdit && !canDelete && !canModerate) return null;

  const moderate = (next: ContentStatus, note?: string) =>
    run(() => moderateForumItemAction({ type: FORUM_POST_TYPE, id: replyId, status: next, note: note || undefined, version }), {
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
            aria-label="More actions for this reply"
            aria-busy={pending || undefined}
          >
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-52"
          onCloseAutoFocus={(event) => {
            if (dialog) event.preventDefault();
          }}
        >
          {(canEdit || canDelete) && (
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">Your reply</DropdownMenuLabel>
              {canEdit && (
                <DropdownMenuItem onSelect={onEdit}>
                  <Pencil aria-hidden />
                  Edit reply
                </DropdownMenuItem>
              )}
              {canDelete && (
                <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}>
                  <Trash2 aria-hidden />
                  Delete reply
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          )}
          {(canEdit || canDelete) && canModerate && <DropdownMenuSeparator />}
          {canModerate && (
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">Moderation</DropdownMenuLabel>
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
        title="Delete your reply?"
        description="Your words will be removed. If classmates replied after you, a “Removed by the author” note keeps the conversation in order."
        confirmLabel="Delete reply"
        destructive
        pending={pending}
        returnFocusRef={triggerRef}
        onConfirm={() =>
          run(() => deleteReplyAction(replyId), {
            onSuccess: (result) => {
              setDialog(null);
              if (result.threadDeleted) router.push("/forum");
            },
          })
        }
      />
      <ConfirmAction
        open={dialog === "hide"}
        onOpenChange={(open) => setDialog(open ? "hide" : null)}
        title="Hide this reply from members?"
        description="It disappears for everyone except moderators and its author. You can restore it later."
        confirmLabel="Hide reply"
        destructive
        pending={pending}
        note={{ label: "Note for moderators", placeholder: "e.g. Unkind to a classmate" }}
        returnFocusRef={triggerRef}
        onConfirm={(note) => moderate("hidden", note)}
      />
    </>
  );
}
