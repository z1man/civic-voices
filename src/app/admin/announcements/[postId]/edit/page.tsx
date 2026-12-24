import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { NoAccess } from "@/modules/admin/components/no-access";
import { EditorScreen } from "@/modules/announcements/components/editor/editor-screen";
import { getStaffAnnouncement } from "@/modules/announcements/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Edit announcement" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/announcements")!;

export default async function EditAnnouncementPage({ params }: PageProps<"/admin/announcements/[postId]/edit">) {
  const [viewer, { postId }] = await Promise.all([requireUser(), params]);
  if (!can(viewer, "announcements.publish")) return <NoAccess item={nav} />;
  const now = new Date();
  const post = await getStaffAnnouncement(viewer, postId, now);
  if (!post) notFound();
  return <EditorScreen viewer={viewer} id={post.id} post={post} now={now} />;
}
