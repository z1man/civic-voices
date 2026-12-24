"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, BadgeCheck, CircleX, ShieldCheck, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useServerAction } from "@/hooks/use-server-action";
import type { ContentStatus } from "@/lib/moderation/types";
import { cn } from "@/lib/utils";
import { NoteDialog } from "@/modules/admin/components/note-dialog";
import { deleteResourceAction, markCheckedAction, reviewResourceAction, setFeaturedAction } from "../actions";

type Size = "sm" | "default" | "lg";

/** Names the resource for screen readers when a list shows the same button many times. */
const About = ({ title }: { title?: string }) => (title ? <span className="sr-only"> {title}</span> : null);

export type ReviewButtonsProps = {
  id: string;
  title: string;
  status: ContentStatus;
  /** `resourceVersion` of what is on screen: approving is refused if the author changed it since. */
  version: string;
};

/** Approve or turn down something that isn't in the library, or put it back after it was archived. */
export function ReviewButtons({ id, title, status, version }: ReviewButtonsProps) {
  const [open, setOpen] = useState(false);
  const approve = useServerAction();
  const reject = useServerAction();
  const restoring = status === "hidden";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="lg"
        disabled={approve.pending || reject.pending}
        aria-busy={approve.pending || undefined}
        onClick={() => approve.run(() => reviewResourceAction({ id, status: "published", version }))}
      >
        {approve.pending ? <Spinner aria-hidden data-icon="inline-start" /> : restoring ? <ArchiveRestore aria-hidden data-icon="inline-start" /> : <ShieldCheck aria-hidden data-icon="inline-start" />}
        {restoring ? "Restore" : "Approve"}
      </Button>
      {status === "pending" && (
        <>
          <Button type="button" size="lg" variant="outline" disabled={approve.pending || reject.pending} onClick={() => setOpen(true)}>
            <CircleX aria-hidden data-icon="inline-start" />
            Don&apos;t approve
          </Button>
          <NoteDialog
            open={open}
            onOpenChange={(next) => {
              setOpen(next);
              if (next) reject.reset();
            }}
            title="Don't approve this resource?"
            description={`“${title}” stays out of the library. The person who shared it gets a short, private notice and can edit it and try again.`}
            confirmLabel="Don't approve"
            destructive
            pending={reject.pending}
            result={reject.result}
            onConfirm={(note) =>
              reject.run(() => reviewResourceAction({ id, status: "rejected", version, note: note || undefined }), {
                toastError: false,
                onSuccess: () => setOpen(false),
              })
            }
          />
        </>
      )}
    </div>
  );
}

/** Take a resource out of the library (it can be restored). */
export function ArchiveButton({ id, title, version, named, size = "default" }: { id: string; title: string; version: string; named?: boolean; size?: Size }) {
  return (
    <ConfirmDialog
      destructive
      title="Archive this resource?"
      description={`“${title}” leaves the library, search, and collections. People who saved it won't see it until you restore it.`}
      confirmLabel="Archive"
      onConfirm={() => reviewResourceAction({ id, status: "hidden", version })}
      trigger={
        <Button type="button" variant="ghost" size={size} className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
          <Archive aria-hidden data-icon="inline-start" />
          Archive
          {named && <About title={title} />}
        </Button>
      }
    />
  );
}

/** Put an archived resource back, from the staff list. */
export function RestoreButton({ id, title, version, size = "default" }: { id: string; title: string; version: string; size?: Size }) {
  return (
    <ConfirmDialog
      // The words changed: close the dialog, so they are read before anyone clicks again.
      key={version}
      title="Restore this resource?"
      description={`“${title}” goes back into the library and its collections.`}
      confirmLabel="Restore"
      onConfirm={() => reviewResourceAction({ id, status: "published", version })}
      trigger={
        <Button type="button" variant="outline" size={size}>
          <ArchiveRestore aria-hidden data-icon="inline-start" />
          Restore
          <About title={title} />
        </Button>
      }
    />
  );
}
/** "Staff pick" toggle. The name stays the same; `aria-pressed` says whether it's on. `quiet`: for long lists. */
export function FeatureButton({ id, title, featured, named, quiet = false, size = "default" }: { id: string; title: string; featured: boolean; named?: boolean; quiet?: boolean; size?: Size }) {
  const { pending, run } = useServerAction();
  return (
    <Button
      type="button"
      variant={quiet && !featured ? "ghost" : "outline"}
      size={size}
      aria-pressed={featured}
      aria-disabled={pending || undefined}
      onClick={() => !pending && run(() => setFeaturedAction(id, !featured))}
      className={cn(
        quiet && !featured && "text-muted-foreground",
        featured && "border-sun/60 bg-sun-soft text-sun-ink hover:bg-sun-soft hover:text-sun-ink dark:bg-sun-soft dark:hover:bg-sun-soft",
      )}
    >
      {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Star aria-hidden data-icon="inline-start" className={cn(featured && "fill-current")} />}
      Staff pick
      {named && <About title={title} />}
    </Button>
  );
}

/** Record that the link still opens and still belongs in the library. */
export function CheckedButton({ id, title, named, size = "default" }: { id: string; title: string; named?: boolean; size?: Size }) {
  const { pending, run } = useServerAction();
  return (
    <Button type="button" variant="outline" size={size} disabled={pending} aria-busy={pending || undefined} onClick={() => run(() => markCheckedAction(id))}>
      {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <BadgeCheck aria-hidden data-icon="inline-start" />}
      Mark as checked
      {named && <About title={title} />}
    </Button>
  );
}

/** Delete your own resource (or a club pick you added that isn't approved yet) for good. */
export function DeleteResourceButton({ id, title, published, backTo }: { id: string; title: string; published: boolean; backTo: string }) {
  const router = useRouter();
  return (
    <ConfirmDialog
      destructive
      title="Delete this resource?"
      description={
        published
          ? `“${title}” is removed for everyone, including people who saved it. Any XP you earned stays yours. This can't be undone.`
          : `“${title}” is deleted for good. This can't be undone.`
      }
      confirmLabel="Delete resource"
      onConfirm={async () => {
        const result = await deleteResourceAction(id);
        if (!result.ok) return result;
        toast.success(result.message ?? "Deleted.");
        router.replace(backTo);
      }}
      trigger={
        <Button type="button" variant="ghost" size="lg" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 aria-hidden data-icon="inline-start" />
          Delete
        </Button>
      }
    />
  );
}
