import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { ForumGuidelines } from "@/modules/forum/components/forum-aside";
import { ForumPostingNotice } from "@/modules/forum/components/posting-notice";
import { ThreadForm } from "@/modules/forum/components/thread-form";
import { listPostableCategories, postsNeedReview } from "@/modules/forum/queries";
import { categoryHref } from "@/modules/forum/service";

export const metadata: Metadata = { title: "Start a discussion · Forum" };

export default async function NewThreadPage({ searchParams }: PageProps<"/forum/new">) {
  const user = await requireUser();
  const query = await searchParams;
  const [categories, reviewed] = await Promise.all([listPostableCategories(user), postsNeedReview(user)]);
  const requested = categories.find((category) => category.slug === query.category);
  const backHref = requested ? categoryHref(requested.slug) : "/forum";

  return (
    <>
      <PageHeader
        size="compact"
        title="Start a discussion"
        description="Ask a question, share an idea, or celebrate a small win. Kind, specific posts get the best replies."
        emoji="speech-balloon"
        tone="teal"
        breadcrumb={[
          { label: "Forum", href: "/forum" },
          ...(requested ? [{ label: requested.name, href: categoryHref(requested.slug) }] : []),
          { label: "New discussion" },
        ]}
      />
      <ForumPostingNotice user={user} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        {can(user, "content.post") && categories.length > 0 ? (
          <ThreadForm
            mode="create"
            categories={categories.map(({ slug, name, description, emoji, tone, staffOnlyThreads }) => ({
              slug,
              name,
              description,
              emoji,
              tone,
              staffOnlyThreads,
            }))}
            initial={{ category: requested?.slug ?? "" }}
            reviewed={reviewed}
            cancelHref={backHref}
          />
        ) : (
          <EmptyState
            emoji="speech-balloon"
            title="Posting isn't open for your account yet"
            description="You can still read every discussion and follow along."
            action={
              <Button asChild size="lg">
                <Link href="/forum">Browse the forum</Link>
              </Button>
            }
          />
        )}
        <ForumGuidelines />
      </div>
    </>
  );
}
