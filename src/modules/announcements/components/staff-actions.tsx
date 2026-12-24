"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, ArrowUpRight, Eye, Megaphone, MegaphoneOff, Pencil, Pin, PinOff, Rocket, Trash2, Undo2 } from "lucide-react";
import { AnnouncementBanner } from "@/components/app/shell-banners";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/use-server-action";
import type { Announcement as SiteBanner } from "@/lib/settings";
import {
  archiveAnnouncementAction,
  deleteAnnouncementAction,
  pinAnnouncementAction,
  publishAnnouncementAction,
  removeBannerAction,
  restoreAnnouncementAction,
  showBannerAction,
  unscheduleAnnouncementAction,
  type SaveResult,
} from "../actions";
import type { AnnouncementAudience, AnnouncementCategory, AnnouncementPhase } from "../constants";
import type { PlanLine } from "../service";
import { ConfirmPublish } from "./confirm-publish";

const WIDE = "w-full";
const QUIET_DANGER = "w-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive";

export type StaffActionsPost = {
  id: string;
  /** The version on screen; publishing a newer one is refused. */
  version: number;
  title: string;
  summary: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  phase: AnnouncementPhase;
  pinned: boolean;
  canDelete: boolean;
  /** Where readers see it while it's live. */
  readerHref: string;
  /** "Tue, Jan 5 at 8:00 AM" */
  publishedLabel: string | null;
  restoresTo: "live" | "draft";
  /** Its one-time notification is already out. */
  notified: boolean;
};

function restoreText({ restoresTo, publishedLabel, notified }: StaffActionsPost): string {
  if (restoresTo === "live") {
    const back = `It goes back up right away with its original date${publishedLabel ? ` (${publishedLabel})` : ""}.`;
    return `${back} ${notified ? "Nobody gets another notification." : "Its readers get their notification then, because it was taken down before one went out."}`;
  }
  return `Its end date has passed, so it comes back as a draft. Publish it again when it's ready.${notified ? " Nobody gets another notification." : ""}`;
}

function PublishButton({ post, plan, notifies, primary }: { post: StaffActionsPost; plan: readonly PlanLine[]; notifies: boolean; primary: boolean }) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction<SaveResult>();
  return (
    <>
      <Button type="button" size="lg" variant={primary ? "default" : "outline"} className={WIDE} onClick={() => setOpen(true)}>
        <Rocket aria-hidden data-icon="inline-start" />
        Publish now
      </Button>
      <ConfirmPublish
        open={open}
        onOpenChange={setOpen}
        title="Publish this announcement?"
        confirmLabel="Publish now"
        cancelLabel="Cancel"
        icon={Rocket}
        plan={plan}
        audience={post.audience}
        notification={notifies ? { title: post.title, body: post.summary, category: post.category } : null}
        pending={pending}
        onConfirm={() =>
          run(() => publishAnnouncementAction({ id: post.id, version: post.version }), { onSuccess: () => setOpen(false), onError: () => setOpen(false) })
        }
      />
    </>
  );
}

function PinButton({ id, pinned }: { id: string; pinned: boolean }) {
  const { pending, run } = useServerAction();
  const Icon = pinned ? PinOff : Pin;
  return (
    <Button
      type="button"
      size="lg"
      variant="outline"
      className={WIDE}
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={() => run(() => pinAnnouncementAction(id, !pinned))}
    >
      <Icon aria-hidden data-icon="inline-start" />
      {pinned ? "Unpin" : "Pin to the top"}
    </Button>
  );
}

function DeleteButton({ post }: { post: StaffActionsPost }) {
  const router = useRouter();
  const archived = post.phase === "archived";
  return (
    <ConfirmDialog
      destructive
      title={archived ? "Delete it for good?" : "Delete this draft?"}
      description={
        archived
          ? "The announcement and its record of who confirmed it are gone for good. This can't be undone."
          : "The draft is gone for good. This can't be undone."
      }
      confirmLabel="Delete"
      trigger={
        <Button size="lg" variant="ghost" className={QUIET_DANGER}>
          <Trash2 aria-hidden data-icon="inline-start" />
          {archived ? "Delete for good" : "Delete draft"}
        </Button>
      }
      onConfirm={async () => {
        const result = await deleteAnnouncementAction(post.id);
        if (result.ok) router.replace(`/admin/announcements?view=${archived ? "archived" : "drafts"}`);
        return result;
      }}
    />
  );
}

/** What can be done with one announcement, for the phase it is in. The services check everything again. */
export function StaffActions({ post, plan, notifies }: { post: StaffActionsPost; plan: readonly PlanLine[]; notifies: boolean }) {
  const { phase } = post;
  const edit = (label: string, primary = false) => (
    <Button asChild size="lg" variant={primary ? "default" : "outline"} className={WIDE}>
      <Link href={`/admin/announcements/${post.id}/edit`}>
        <Pencil aria-hidden data-icon="inline-start" />
        {label}
      </Link>
    </Button>
  );

  return (
    <div className="grid gap-2">
      {phase === "draft" && (
        <>
          <PublishButton post={post} plan={plan} notifies={notifies} primary />
          {edit("Edit draft")}
          {post.canDelete && <DeleteButton post={post} />}
        </>
      )}

      {phase === "scheduled" && (
        <>
          {edit("Edit or reschedule", true)}
          <PublishButton post={post} plan={plan} notifies={notifies} primary={false} />
          <ConfirmDialog
            title="Take it off the schedule?"
            description="It becomes a draft again and won't go live by itself. Its date is kept, so you can schedule it again."
            confirmLabel="Move to drafts"
            trigger={
              <Button size="lg" variant="ghost" className="w-full text-muted-foreground">
                <Undo2 aria-hidden data-icon="inline-start" />
                Move to drafts
              </Button>
            }
            onConfirm={() => unscheduleAnnouncementAction(post.id)}
          />
        </>
      )}

      {phase === "live" && (
        <>
          <Button asChild size="lg" variant="outline" className={WIDE}>
            <Link href={post.readerHref} target="_blank">
              <Eye aria-hidden data-icon="inline-start" />
              See it as readers do
              <ArrowUpRight aria-hidden data-icon="inline-end" />
              <span className="sr-only">(opens in a new tab)</span>
            </Link>
          </Button>
          {edit("Edit")}
          <PinButton id={post.id} pinned={post.pinned} />
          <ConfirmDialog
            destructive
            title="Take this announcement down?"
            description={
              post.audience === "public"
                ? "It disappears from the public news page, the feed, the notice board, and everyone's notifications right away. People may still have copies. You can restore it later."
                : "It disappears from the notice board and from everyone's notifications right away. You can restore it later."
            }
            confirmLabel="Take it down"
            trigger={
              <Button size="lg" variant="ghost" className={QUIET_DANGER}>
                <Archive aria-hidden data-icon="inline-start" />
                Take it down
              </Button>
            }
            onConfirm={() => archiveAnnouncementAction(post.id)}
          />
        </>
      )}

      {phase === "expired" && (
        <>
          {edit("Change the end date", true)}
          <ConfirmDialog
            title="Move it to the archive?"
            description="Nothing changes for readers: they already can't see it. You can restore it as a draft later."
            confirmLabel="Archive"
            trigger={
              <Button size="lg" variant="outline" className={WIDE}>
                <Archive aria-hidden data-icon="inline-start" />
                Archive
              </Button>
            }
            onConfirm={() => archiveAnnouncementAction(post.id)}
          />
        </>
      )}

      {phase === "archived" && (
        <>
          <ConfirmDialog
            title="Restore this announcement?"
            description={restoreText(post)}
            confirmLabel={post.restoresTo === "live" ? "Restore" : "Restore as a draft"}
            trigger={
              <Button size="lg" className={WIDE}>
                <ArchiveRestore aria-hidden data-icon="inline-start" />
                Restore
              </Button>
            }
            onConfirm={() => restoreAnnouncementAction(post.id)}
          />
          {post.canDelete && <DeleteButton post={post} />}
        </>
      )}
    </div>
  );
}

/** Put the announcement at the top of every members page, or take it down again (advisor only). */
export function BannerControl({ id, banner, isCurrent, replaces }: { id: string; banner: SiteBanner; isCurrent: boolean; replaces: string | null }) {
  return (
    <>
      <p className="text-sm text-muted-foreground">
        {isCurrent
          ? "This is at the top of every members page. It comes down by itself when the announcement ends or is taken down."
          : "Show the title at the top of every members page, with a link to the announcement."}
      </p>
      <div inert className="my-4 overflow-hidden rounded-lg ring-1 ring-foreground/10 [&_[role=region]]:border-b-0 [&_[role=region]]:px-3">
        <AnnouncementBanner announcement={banner} />
      </div>
      {isCurrent ? (
        <ConfirmDialog
          title="Take the banner down?"
          description="It disappears from the top of every members page right away. The announcement itself stays up."
          confirmLabel="Take the banner down"
          trigger={
            <Button size="lg" variant="outline" className={WIDE}>
              <MegaphoneOff aria-hidden data-icon="inline-start" />
              Take the banner down
            </Button>
          }
          onConfirm={() => removeBannerAction(id)}
        />
      ) : (
        <ConfirmDialog
          title="Show this as the site banner?"
          description={
            replaces
              ? `It replaces the banner that is up now: “${replaces}”.`
              : "Everyone who signs in sees it at the top of every page, until you take it down or the announcement ends."
          }
          confirmLabel="Show as site banner"
          trigger={
            <Button size="lg" variant="outline" className={WIDE}>
              <Megaphone aria-hidden data-icon="inline-start" />
              Show as site banner
            </Button>
          }
          onConfirm={() => showBannerAction(id)}
        />
      )}
    </>
  );
}
