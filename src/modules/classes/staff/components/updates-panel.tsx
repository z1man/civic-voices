"use client";

import { useCallback, useState } from "react";
import { Pencil, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Markdown } from "@/components/shared/markdown";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { RelativeTime } from "@/components/shared/relative-time";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/use-server-action";
import { cn } from "@/lib/utils";
import { CLASS_LIMITS } from "../../constants";
import { deleteUpdateAction, editUpdateAction, pinUpdateAction, postUpdateAction, type SavedState } from "../actions";
import type { ClassUpdate } from "../queries";
import { BusyButton, CheckField, useSaved } from "./form";
import { Pill } from "./pills";

const failure = (state: SavedState) => (state && !state.ok && !state.fieldErrors ? state : null);

function PostForm({ classId, note, onDone }: { classId: string; note: string; onDone: () => void }) {
  const { state, pending, formProps } = useActionForm<SavedState>(postUpdateAction, null);
  useSaved(state, onDone);
  return (
    <form {...formProps} noValidate className="grid gap-4 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:p-5">
      <input type="hidden" name="classId" value={classId} />
      <MarkdownEditor
        name="body"
        label="New update"
        rows={5}
        autoFocus
        required
        maxLength={CLASS_LIMITS.update}
        placeholder="What should the class know?"
        helperText={note}
        error={getFieldError(state, "body")}
      />
      <CheckField name="pinned" label="Pin to the top of the class page" />
      <FormMessage result={failure(state)} />
      <div className="flex flex-wrap gap-2">
        <BusyButton type="submit" busy={pending} busyLabel="Posting…">
          Post update
        </BusyButton>
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function EditForm({ classId, update, onDone }: { classId: string; update: ClassUpdate; onDone: () => void }) {
  const { state, pending, formProps } = useActionForm<SavedState>(editUpdateAction, null);
  useSaved(state, onDone);
  return (
    <form {...formProps} noValidate className="mt-3 grid gap-3">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="updateId" value={update.id} />
      <MarkdownEditor
        name="body"
        aria-label="Edit update"
        rows={5}
        autoFocus
        required
        maxLength={CLASS_LIMITS.update}
        defaultValue={update.body}
        helperText="Students see that it was edited. They don't get another notification."
        error={getFieldError(state, "body")}
      />
      <FormMessage result={failure(state)} />
      <div className="flex flex-wrap gap-2">
        <BusyButton type="submit" size="sm" busy={pending} busyLabel="Saving…">
          Save update
        </BusyButton>
        <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function UpdateItem({ classId, update, readOnly }: { classId: string; update: ClassUpdate; readOnly: boolean }) {
  const [editing, setEditing] = useState(false);
  const { pending, run } = useServerAction();
  const close = useCallback(() => setEditing(false), []);
  return (
    <li className={cn("rounded-xl bg-card p-4 shadow-xs ring-1 sm:p-5", update.pinned ? "ring-sun/60" : "ring-foreground/8")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
        {update.author ? <UserChip user={update.author} size="sm" showUsername={false} /> : <span className="text-muted-foreground">Former teacher</span>}
        <span className="text-xs text-muted-foreground">
          <RelativeTime date={update.createdAt} />
          {update.editedAt && " · edited"}
        </span>
        {update.pinned && (
          <Pill tone="sun" icon={Pin}>
            Pinned
          </Pill>
        )}
      </div>
      {editing ? (
        <EditForm classId={classId} update={update} onDone={close} />
      ) : (
        <>
          <Markdown source={update.body} size="sm" className="mt-3" />
          {!readOnly && (
            <div className="mt-3 -ml-2 flex flex-wrap gap-1">
              {update.canEdit && (
                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setEditing(true)}>
                  <Pencil aria-hidden data-icon="inline-start" />
                  Edit
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                disabled={pending}
                onClick={() => run(() => pinUpdateAction(classId, update.id, !update.pinned))}
              >
                {update.pinned ? <PinOff aria-hidden data-icon="inline-start" /> : <Pin aria-hidden data-icon="inline-start" />}
                {update.pinned ? "Unpin" : "Pin"}
              </Button>
              <ConfirmDialog
                destructive
                title="Delete this update?"
                description="It disappears from the class page. Notifications that already went out stay. This can't be undone."
                confirmLabel="Delete update"
                onConfirm={() => deleteUpdateAction(classId, update.id)}
                trigger={
                  <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 aria-hidden data-icon="inline-start" />
                    Delete
                  </Button>
                }
              />
            </div>
          )}
        </>
      )}
    </li>
  );
}

/** Class updates: post, edit, pin and delete what students see at the top of the class page. */
export function UpdatesPanel({ classId, updates, draft, readOnly }: { classId: string; updates: ClassUpdate[]; draft: boolean; readOnly: boolean }) {
  const [writing, setWriting] = useState(false);
  const close = useCallback(() => setWriting(false), []);
  const note = draft
    ? "The class is still a draft: students see this once you publish it, and nobody is notified now."
    : "Every student in the class gets a notification. Questions go to Q&A.";
  const start = (
    <Button type="button" onClick={() => setWriting(true)}>
      <Plus aria-hidden data-icon="inline-start" />
      Write an update
    </Button>
  );
  return (
    <section aria-labelledby="updates-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="updates-title" className="font-display text-xl font-semibold tracking-tight">
          Class updates
        </h2>
        {!writing && !readOnly && updates.length > 0 && start}
      </div>
      {writing && <PostForm classId={classId} note={note} onDone={close} />}
      {updates.length > 0 ? (
        <ul className="grid gap-3">
          {updates.map((update) => (
            <UpdateItem key={update.id} classId={classId} update={update} readOnly={readOnly} />
          ))}
        </ul>
      ) : (
        !writing && (
          <EmptyState
            size="sm"
            level={3}
            emoji="megaphone"
            tone="grape"
            title="No updates yet"
            description="Tell the class what to bring, what changed, or what went well. Updates appear at the top of the class page."
            action={readOnly ? undefined : start}
          />
        )
      )}
    </section>
  );
}
