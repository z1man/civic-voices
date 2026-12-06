import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { PostingNotice } from "@/modules/qa/components/posting-notice";
import { AskTips } from "@/modules/qa/components/qa-guide";
import { QuestionForm } from "@/modules/qa/components/question-form";
import { getQuestionForEdit } from "@/modules/qa/queries";

export const metadata: Metadata = { title: "Edit question · Q&A" };

export default async function Page({ params }: PageProps<"/qa/[questionId]/edit">) {
  const user = await requireUser();
  const { questionId } = await params;
  const question = await getQuestionForEdit(user, questionId);
  if (!question) notFound();
  const href = `/qa/${question.id}`;

  return (
    <>
      <PageHeader
        size="compact"
        title="Edit your question"
        description="Changed words are checked again. If a moderator needs a look, your question shows “Awaiting approval” until then."
        emoji="pencil"
        tone="sky"
        breadcrumb={[{ label: "Q&A", href: "/qa" }, { label: "Question", href }, { label: "Edit" }]}
        actions={question.status !== "published" && <StatusBadge status={question.status} />}
      />
      <PostingNotice user={user} />
      {can(user, "content.post") && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
          <div className="min-w-0 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
            <QuestionForm
              mode="edit"
              id={question.id}
              defaultValues={{ title: question.title, body: question.body, tags: question.tags, askAdvisor: question.askAdvisor }}
              cancelHref={href}
            />
          </div>
          <aside aria-label="How to ask" className="lg:sticky lg:top-20">
            <AskTips />
          </aside>
        </div>
      )}
    </>
  );
}
