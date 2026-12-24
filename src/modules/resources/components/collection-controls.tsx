"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { useServerAction } from "@/hooks/use-server-action";
import type { ActionResult } from "@/lib/actions";
import {
  addToCollectionAction, deleteCollectionAction, moveCollectionAction, moveCollectionItemAction, removeFromCollectionAction,
  setCollectionPublishedAction,
} from "../actions";

type Direction = "up" | "down";

/**
 * Up and down buttons for an ordered list. They stay focusable at the ends and take the focus back after the row
 * moved, so someone on a keyboard can press the same button again.
 */
function MoveButtons({ title, position, total, move }: { title: string; position: number; total: number; move: (direction: Direction) => Promise<ActionResult> }) {
  const { pending, run } = useServerAction();
  const [announcement, setAnnouncement] = useState("");
  const buttons = { up: useRef<HTMLButtonElement>(null), down: useRef<HTMLButtonElement>(null) };

  function go(direction: Direction) {
    const target = direction === "up" ? position - 1 : position + 1;
    if (pending || target < 1 || target > total) return;
    run(() => move(direction), {
      onSuccess: () => {
        setAnnouncement(`“${title}” is number ${target} of ${total} now.`);
        requestAnimationFrame(() => buttons[direction].current?.focus());
      },
    });
  }

  const atEnd = { up: position === 1, down: position === total };
  return (
    <span className="inline-flex shrink-0">
      {(["up", "down"] as const).map((direction) => {
        const Icon = direction === "up" ? ArrowUp : ArrowDown;
        return (
          <Button
            key={direction}
            ref={buttons[direction]}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Move “${title}” ${direction}`}
            aria-disabled={atEnd[direction] || pending || undefined}
            onClick={() => go(direction)}
            className="text-muted-foreground aria-disabled:opacity-35 aria-disabled:hover:bg-transparent"
          >
            <Icon aria-hidden />
          </Button>
        );
      })}
      <span role="status" className="sr-only">{announcement}</span>
    </span>
  );
}

export function MoveCollectionButtons({ id, title, position, total }: { id: string; title: string; position: number; total: number }) {
  return <MoveButtons title={title} position={position} total={total} move={(direction) => moveCollectionAction(id, direction)} />;
}

export function MoveItemButtons({ collectionId, itemId, ...row }: { collectionId: string; itemId: string; title: string; position: number; total: number }) {
  return <MoveButtons {...row} move={(direction) => moveCollectionItemAction(collectionId, itemId, direction)} />;
}

export function RemoveItemButton({ collectionId, itemId, title }: { collectionId: string; itemId: string; title: string }) {
  const { pending, run } = useServerAction();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`Remove “${title}” from this collection`}
      title="Remove from this collection"
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={() => run(() => removeFromCollectionAction(collectionId, itemId))}
      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
    >
      {pending ? <Spinner aria-hidden /> : <X aria-hidden />}
    </Button>
  );
}

export function AddItemButton({ collectionId, itemId, title }: { collectionId: string; itemId: string; title: string }) {
  const { pending, run } = useServerAction();
  return (
    <Button type="button" variant="outline" size="sm" disabled={pending} aria-busy={pending || undefined} onClick={() => run(() => addToCollectionAction(collectionId, itemId))}>
      {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Plus aria-hidden data-icon="inline-start" />}
      Add<span className="sr-only"> {title}</span>
    </Button>
  );
}

/** From a resource's own page: put it at the end of a collection. */
export function AddToCollection({ itemId, options }: { itemId: string; options: { id: string; title: string }[] }) {
  const { pending, run } = useServerAction();
  const [choice, setChoice] = useState("");
  const selected = options.some((option) => option.id === choice) ? choice : "";
  if (options.length === 0) return null;
  return (
    <div className="flex items-center gap-2">
      <NativeSelect value={selected} onChange={(event) => setChoice(event.target.value)} disabled={pending} aria-label="Add to a collection" className="min-w-0 flex-1">
        <NativeSelectOption value="">Add to a collection…</NativeSelectOption>
        {options.map((option) => (
          <NativeSelectOption key={option.id} value={option.id}>{option.title}</NativeSelectOption>
        ))}
      </NativeSelect>
      <Button type="button" variant="outline" disabled={!selected || pending} aria-busy={pending || undefined} onClick={() => run(() => addToCollectionAction(selected, itemId), { onSuccess: () => setChoice("") })}>
        {pending && <Spinner aria-hidden data-icon="inline-start" />}
        Add
      </Button>
    </div>
  );
}

export function PublishCollectionButton({ id, title, published, size = "default" }: { id: string; title?: string; published: boolean; size?: "sm" | "default" }) {
  const { pending, run } = useServerAction();
  const Icon = published ? EyeOff : Eye;
  return (
    <Button
      type="button"
      variant={published ? "outline" : "default"}
      size={size}
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={() => run(() => setCollectionPublishedAction(id, !published))}
    >
      {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Icon aria-hidden data-icon="inline-start" />}
      {published ? "Unpublish" : "Publish"}
      {title && <span className="sr-only"> {title}</span>}
    </Button>
  );
}

export function DeleteCollectionButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      destructive
      title="Delete this collection?"
      description={`“${title}” is deleted for good. The resources in it stay in the library.`}
      confirmLabel="Delete collection"
      onConfirm={async () => {
        const result = await deleteCollectionAction(id);
        if (!result.ok) return result;
        toast.success(result.message ?? "Deleted.");
        router.replace("/admin/resources/collections");
      }}
      trigger={
        <Button type="button" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 aria-hidden data-icon="inline-start" />
          Delete
        </Button>
      }
    />
  );
}
