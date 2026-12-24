import "server-only";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/lib/auth/types";
import { clubTimeOfDay } from "@/lib/dates";
import { clubDayKey } from "@/lib/time";
import { canManageAudience, PUBLIC_LOCKED, writeDeniedReason } from "../../access";
import { DEFAULT_EXPIRY_TIME, DEFAULT_PUBLISH_TIME } from "../../constants";
import { getAudienceReach, type StaffPostDetail } from "../../queries";
import { AnnouncementEditor, type EditorValues } from "./announcement-editor";

const BLANK: EditorValues = {
  title: "",
  summary: "",
  body: "",
  category: "news",
  audience: "members",
  pinned: false,
  needsAck: false,
  linkUrl: "",
  linkLabel: "",
  timing: "now",
  publishDate: "",
  publishTime: DEFAULT_PUBLISH_TIME,
  expires: false,
  expiresDate: "",
  expiresTime: DEFAULT_EXPIRY_TIME,
};

function toValues(post: StaffPostDetail, now: Date): EditorValues {
  // A planned date that has already passed is no longer a plan.
  const planned = post.publishAt && post.publishAt > now ? post.publishAt : null;
  return {
    title: post.title,
    summary: post.ownSummary,
    body: post.body,
    category: post.category,
    audience: post.audience,
    pinned: post.pinned,
    needsAck: post.needsAck,
    linkUrl: post.linkUrl ?? "",
    linkLabel: post.linkLabel ?? "",
    timing: planned ? "later" : "now",
    publishDate: planned ? clubDayKey(planned) : "",
    publishTime: planned ? clubTimeOfDay(planned) : DEFAULT_PUBLISH_TIME,
    expires: !!post.expiresAt,
    expiresDate: post.expiresAt ? clubDayKey(post.expiresAt) : "",
    expiresTime: post.expiresAt ? clubTimeOfDay(post.expiresAt) : DEFAULT_EXPIRY_TIME,
  };
}

/** Why the viewer can't edit this post right now, or null. */
function blocked(viewer: SessionUser, post: StaffPostDetail | null): { title: string; description: string } | null {
  const denied = writeDeniedReason(viewer);
  if (denied) return { title: "You can't write announcements yet", description: denied };
  if (post && !post.canManage) return { title: "Public news is locked", description: PUBLIC_LOCKED };
  if (post?.phase === "archived") return { title: "This announcement is archived", description: "Restore it from its page before you edit it." };
  return null;
}

/** The editor for a new post (`post` is null) or an existing one, or a note about why it can't be edited. */
export async function EditorScreen({ viewer, id, post, now }: { viewer: SessionUser; id: string; post: StaffPostDetail | null; now: Date }) {
  const back = post ? `/admin/announcements/${post.id}` : "/admin/announcements";
  const stop = blocked(viewer, post);
  const fresh = !post || (post.phase === "draft" && !post.notifiedAt);
  const header = (
    <PageHeader
      size="compact"
      title={!post ? "New announcement" : fresh ? "Edit draft" : "Edit announcement"}
      description={
        stop
          ? undefined
          : fresh
            ? "Drafts stay private to student leaders and the advisor until you publish or schedule them."
            : "The link stays the same, and nobody gets a second notification."
      }
      emoji="megaphone"
      tone="coral"
      breadcrumb={[{ label: "Announcements", href: "/admin/announcements" }, ...(post ? [{ label: post.title, href: back }, { label: "Edit" }] : [{ label: "New" }])]}
    />
  );

  if (stop) {
    return (
      <>
        {header}
        <EmptyState
          icon={LockKeyhole}
          tone="ink"
          title={stop.title}
          description={stop.description}
          action={
            <Button asChild variant="outline">
              <Link href={back}>{post ? "Back to the announcement" : "Back to announcements"}</Link>
            </Button>
          }
        />
      </>
    );
  }

  const reach = await getAudienceReach(viewer, viewer.id, now);
  return (
    <>
      {header}
      {/* Next keeps a page's state when only the address changes, so each announcement needs an editor of its own. */}
      <AnnouncementEditor
        key={id}
        id={id}
        version={post?.version ?? 0}
        initial={post ? toValues(post, now) : BLANK}
        phase={post && post.phase !== "archived" ? post.phase : "draft"}
        canPublishPublic={canManageAudience(viewer, "public")}
        reach={reach}
        notifiedAt={post?.notifiedAt ?? null}
        publishedAt={post && (post.phase === "live" || post.phase === "expired") ? post.publishAt : null}
        confirmed={post?.stats?.acknowledged ?? 0}
        today={clubDayKey(now)}
        now={now}
        cancelHref={back}
      />
    </>
  );
}
