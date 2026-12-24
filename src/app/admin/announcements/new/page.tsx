import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { NoAccess } from "@/modules/admin/components/no-access";
import { EditorScreen } from "@/modules/announcements/components/editor/editor-screen";
import { getStaffAnnouncement } from "@/modules/announcements/queries";
import { isUuid } from "@/modules/blog/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "New announcement" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/announcements")!;

/**
 * The new post's id is in the address from the start (`?id=`). Saving a draft doesn't have to move to another
 * page, and reloading or coming back opens the same draft instead of an empty form.
 */
export default async function NewAnnouncementPage({ searchParams }: PageProps<"/admin/announcements/new">) {
  const [viewer, { id }] = await Promise.all([requireUser(), searchParams]);
  if (!can(viewer, "announcements.publish")) return <NoAccess item={nav} />;
  if (!isUuid(id)) redirect(`/admin/announcements/new?id=${crypto.randomUUID()}`);
  const now = new Date();
  return <EditorScreen viewer={viewer} id={id} post={await getStaffAnnouncement(viewer, id, now)} now={now} />;
}
