import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { safeAppPath } from "@/lib/text";
import { isQaTag } from "@/modules/qa/constants";
import { PostingNotice } from "@/modules/qa/components/posting-notice";
import { AskTips } from "@/modules/qa/components/qa-guide";
import { QuestionForm } from "@/modules/qa/components/question-form";

export const metadata: Metadata = { title: "Ask a question · Q&A" };

export default async function Page({ searchParams }: PageProps<"/qa/ask">) {
  const user = await requireUser();
  const query = await searchParams;
  const tag = isQaTag(query.tag) ? query.tag : null;
  // "Ask about this lesson" links: ?about=/learn/public-speaking-101/calm-the-nerves
  const about = typeof query.about === "string" && query.about.length <= 200 ? safeAppPath(query.about) : null;
  const canPost = can(user, "content.post");

  return (
    <>
      <PageHeader
        size="compact"
        title="Ask a question"
        description="Classmates, club leaders and the advisor can help. Clear, specific questions get the best answers."
        emoji="red-question-mark"
        tone="sky"
        breadcrumb={[{ label: "Q&A", href: "/qa" }, { label: "Ask a question" }]}
      />
      <PostingNotice user={user} />
      {canPost ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <div className="min-w-0 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
            <QuestionForm mode="create" id={crypto.randomUUID()} defaultTag={tag} about={about} cancelHref={about ?? "/qa"} />
          </div>
          <aside aria-label="How to ask" className="lg:sticky lg:top-20">
            <AskTips />
          </aside>
        </div>
      ) : (
        <EmptyState
          emoji="open-book"
          tone="sky"
          title="Reading is open to you"
          description="Browse questions and answers from the club any time — you'll be able to ask once posting is available on your account."
          action={
            <Button asChild size="lg">
              <Link href="/qa">Browse questions</Link>
            </Button>
          }
        />
      )}
    </>
  );
}
