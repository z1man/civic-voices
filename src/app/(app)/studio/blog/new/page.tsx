import type { Metadata } from "next";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { writeDeniedReason } from "@/modules/blog/access";
import { AuthorPostEditor } from "@/modules/blog/components/post-editor";
import { DEFAULT_COVER } from "@/modules/blog/constants";

export const metadata: Metadata = { title: "New post · Blog Studio" };

export default async function NewPostPage() {
  const user = await requireUser();
  const denied = writeDeniedReason(user);

  return (
    <>
      <PageHeader
        size="compact"
        title="New post"
        description="Your draft is private until you submit it for review."
        emoji="writing-hand"
        tone="ink"
        breadcrumb={[{ label: "Blog Studio", href: "/studio/blog" }, { label: "New post" }]}
      />
      {denied ? (
        <EmptyState
          icon={LockKeyhole}
          tone="ink"
          title="You can't write posts yet"
          description={denied}
          action={
            <Button asChild variant="outline" size="lg">
              <Link href="/blog">Read the blog instead</Link>
            </Button>
          }
        />
      ) : (
        <AuthorPostEditor
          isNew
          authorName={user.displayName}
          initial={{
            // A stable id from the start: saving twice updates the same draft.
            id: crypto.randomUUID(),
            title: "",
            excerpt: "",
            body: "",
            coverEmoji: DEFAULT_COVER.emoji,
            tone: DEFAULT_COVER.tone,
            tags: [],
          }}
        />
      )}
    </>
  );
}
