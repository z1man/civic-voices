import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { NoAccess } from "@/modules/admin/components/no-access";
import { StaffPostEditor } from "@/modules/blog/components/post-editor";
import { getReviewPost } from "@/modules/blog/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Edit post · Blog review" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/blog")!;

export default async function EditPublishedPostPage({ params }: PageProps<"/admin/blog/[postId]/edit">) {
  const viewer = await requireUser();
  if (!can(viewer, "blog.publish")) return <NoAccess item={nav} />;
  const { postId } = await params;
  const post = await getReviewPost(viewer, postId);
  if (!post) notFound();
  const back = `/admin/blog/${post.id}`;

  return (
    <>
      <PageHeader
        size="compact"
        title="Edit the published post"
        description="Changes go live as soon as you save, and the writer gets a notification. The link stays the same."
        emoji={post.coverEmoji}
        tone={post.tone}
        breadcrumb={[{ label: "Blog review", href: "/admin/blog" }, { label: post.title, href: back }, { label: "Edit" }]}
      />
      {post.status !== "published" || !post.canReview ? (
        <EmptyState
          icon={LockKeyhole}
          tone="ink"
          title={post.canReview ? "Only published posts are edited here" : "You wrote this post"}
          description={
            post.canReview
              ? "Drafts belong to their writers. Ask for changes from the review page instead."
              : "The advisor or another student leader edits your published posts."
          }
          action={
            <Button asChild variant="outline">
              <Link href={back}>Back to the post</Link>
            </Button>
          }
        />
      ) : (
        <StaffPostEditor
          cancelHref={back}
          authorName={post.author.displayName}
          flags={post.flags}
          publishedAt={post.publishedAt}
          initial={{
            id: post.id,
            title: post.title,
            excerpt: post.summary,
            body: post.body,
            coverEmoji: post.coverEmoji,
            tone: post.tone,
            tags: post.tags,
          }}
        />
      )}
    </>
  );
}
