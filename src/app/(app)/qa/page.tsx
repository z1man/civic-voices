import type { Metadata } from "next";
import Link from "next/link";
import { MessageCirclePlus, X } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Highlight } from "@/components/shared/highlight";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { QA_TAG_META } from "@/modules/qa/constants";
import { QaFilterChips, QaSearchForm, QaTopicChips } from "@/modules/qa/components/list-controls";
import { PostingNotice } from "@/modules/qa/components/posting-notice";
import { QaGuide } from "@/modules/qa/components/qa-guide";
import { QuestionCard } from "@/modules/qa/components/question-card";
import { listQuestions, type QuestionList } from "@/modules/qa/queries";
import { parseQaParams, plural, qaListHref, type QaListParams } from "@/modules/qa/service";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Q&A" };

const nav = APP_NAV.find((item) => item.href === "/qa")!;

function summary(list: QuestionList, params: QaListParams): string {
  const parts = [plural(list.total, "question")];
  if (params.filter === "unanswered") parts[0] = `${plural(list.total, "question")} waiting for an answer`;
  if (params.filter === "answered") parts[0] = `${plural(list.total, "answered question")}`;
  if (params.filter === "mine") parts[0] = `${plural(list.total, "question")} you asked`;
  if (params.tag) parts.push(`in ${QA_TAG_META[params.tag].label}`);
  if (params.q) parts.push(`matching “${params.q}”`);
  const text = parts.join(" ");
  return list.totalPages > 1 ? `${text} · page ${list.page} of ${list.totalPages}` : text;
}

function AskButton({ tagHref }: { tagHref?: string }) {
  return (
    <Button asChild size="lg">
      <Link href={tagHref ?? "/qa/ask"}>
        <MessageCirclePlus aria-hidden data-icon="inline-start" />
        Ask a question
      </Link>
    </Button>
  );
}

function EmptyResults({ list, params, canPost }: { list: QuestionList; params: QaListParams; canPost: boolean }) {
  const ask = canPost ? <AskButton tagHref={params.tag ? `/qa/ask?tag=${params.tag}` : undefined} /> : undefined;
  if (list.counts.all === 0 && !params.tag && !params.q) {
    return (
      <EmptyState
        size="lg"
        emoji="red-question-mark"
        tone="sky"
        title="No questions yet — yours could be the first"
        description="Wondering how to open a speech, find volunteer hours, or how the city council decides things? Ask away — classmates and club leaders are here to help."
        action={ask}
      />
    );
  }
  if (params.filter === "mine" && !params.tag && !params.q) {
    return (
      <EmptyState
        emoji="thinking-face"
        tone="sky"
        title="You haven't asked anything yet"
        description="Every great answer starts with a curious question. Ask one — it only takes a minute."
        action={ask}
      />
    );
  }
  if (params.filter === "unanswered" && !params.tag && !params.q) {
    return (
      <EmptyState
        emoji="party-popper"
        tone="leaf"
        title="Every question has an answer"
        description="Wonderful teamwork! Check back soon, or ask something new."
        action={ask}
        secondaryAction={
          <Button asChild variant="ghost" size="lg">
            <Link href="/qa">See all questions</Link>
          </Button>
        }
      />
    );
  }
  return (
    <EmptyState
      emoji="thinking-face"
      tone="sky"
      title="No questions match"
      description={params.q ? "Try a shorter search, a different word, or another topic." : "Nothing here yet. Try another topic or filter."}
      action={
        <Button asChild variant="outline" size="lg">
          <Link href="/qa">Clear filters</Link>
        </Button>
      }
      secondaryAction={ask}
    />
  );
}

export default async function Page({ searchParams }: PageProps<"/qa">) {
  const user = await requireUser();
  const params = parseQaParams(await searchParams);
  const list = await listQuestions(user, params);
  const canPost = can(user, "content.post");
  const filtered = params.filter !== "all" || params.tag !== null || params.q !== "";

  return (
    <>
      <PageHeader
        eyebrow={nav.label}
        title={<>Curious minds, <Highlight>kind</Highlight> answers</>}
        description="Ask about writing, speaking, civics, volunteering or the club — and share what you know. Everything here is members-only and moderated with care."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={canPost && <AskButton />}
      />
      <PostingNotice user={user} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <section aria-labelledby="qa-results-title" className="min-w-0">
          <h2 id="qa-results-title" className="sr-only">Questions</h2>
          <div className="grid gap-2.5">
            <QaSearchForm params={params} />
            <QaFilterChips params={params} counts={list.counts} />
            <QaTopicChips params={params} />
          </div>

          <div className="mt-4 mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
            <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
              {summary(list, params)}
            </p>
            {filtered && (
              <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                <Link href="/qa" scroll={false}>
                  <X aria-hidden data-icon="inline-start" />
                  Clear filters
                </Link>
              </Button>
            )}
          </div>

          {list.questions.length > 0 ? (
            <>
              <ol className="grid gap-3">
                {list.questions.map((question) => (
                  <li key={question.id}>
                    <QuestionCard question={question} query={params.q} />
                  </li>
                ))}
              </ol>
              <PaginationLinks
                page={list.page}
                totalPages={list.totalPages}
                href={(page) => qaListHref({ ...params, page })}
                label="Question pages"
                className="mt-6"
              />
            </>
          ) : (
            <EmptyResults list={list} params={params} canPost={canPost} />
          )}
        </section>

        <aside aria-label={"About Q&A"} className="lg:sticky lg:top-20">
          <QaGuide />
        </aside>
      </div>
    </>
  );
}
