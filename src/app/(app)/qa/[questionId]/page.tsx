import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Clock3, EyeOff, GraduationCap, Pencil, ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Emoji } from "@/components/shared/emoji";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { ReportButton } from "@/components/shared/report-button";
import { Section } from "@/components/shared/section";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { contentVersion } from "@/lib/moderation/version";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { QA_QUESTION_TYPE } from "@/modules/qa/constants";
import { AnswerCard, FilterFlags } from "@/modules/qa/components/answer-card";
import { AnswerForm } from "@/modules/qa/components/answer-form";
import { DeleteQuestionButton } from "@/modules/qa/components/delete-buttons";
import { AdvisorMarker, AuthorRoleBadge, TagPill } from "@/modules/qa/components/markers";
import { ModerateButtons } from "@/modules/qa/components/moderate-buttons";
import { PostingNotice } from "@/modules/qa/components/posting-notice";
import { getQuestion, type QuestionDetail } from "@/modules/qa/queries";
import { plural, qaListHref } from "@/modules/qa/service";

const load = cache(async (questionId: string) => {
  const user = await requireUser();
  return { user, question: await getQuestion(user, questionId) };
});

export async function generateMetadata({ params }: PageProps<"/qa/[questionId]">): Promise<Metadata> {
  const { questionId } = await params;
  const { question } = await load(questionId);
  if (!question) return { title: "Q&A" };
  return { title: question.removed ? "Removed question · Q&A" : `${question.title} · Q&A` };
}

const TIPS = [
  "Explain the why, not just the answer.",
  "Share an example or where you learned it.",
  "Be encouraging — everyone is still learning.",
  "Keep personal details private, always.",
];

function StatusBanner({ question }: { question: QuestionDetail }) {
  if (question.status === "published" || question.removed) return null;
  const own = question.isOwn;
  const copy = {
    pending: own
      ? "A moderator will check your question soon. Until then only you and the moderators can see it, and answers open once it's approved."
      : "This question is waiting for approval. Members can't see it yet.",
    hidden: own
      ? "A moderator hid this question, so members can't see it. If you edit it, the moderators will take another look."
      : "Hidden from members.",
    rejected: own
      ? "This question wasn't approved. Please check the community guidelines — if you edit it, it will be reviewed again."
      : "Not approved. Members can't see it.",
  }[question.status];
  const Icon = question.status === "pending" ? Clock3 : question.status === "hidden" ? EyeOff : ShieldAlert;
  return (
    <div
      role="note"
      className={cn(
        "mb-6 flex items-start gap-3 rounded-xl p-4 text-sm leading-relaxed ring-1",
        question.status === "pending" ? "bg-sun-soft text-sun-ink ring-sun/40" : "bg-muted text-foreground ring-foreground/10",
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="grid gap-1.5">
        <StatusBadge status={question.status} className="bg-background/60" />
        <p>{copy}</p>
      </div>
    </div>
  );
}

function AboutCard({ question }: { question: QuestionDetail }) {
  const accepted = question.answers.some((answer) => answer.isAccepted);
  return (
    <section aria-labelledby="qa-about-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
      <h2 id="qa-about-title" className="font-display text-lg font-semibold tracking-tight">About this question</h2>
      <dl className="mt-4 grid gap-3 text-sm">
        {!question.removed && (
          <div className="grid gap-1">
            <dt className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Asked by</dt>
            <dd className="flex flex-wrap items-center gap-1.5">
              <UserChip user={question.author} size="sm" />
              <AuthorRoleBadge role={question.author.role} />
            </dd>
          </div>
        )}
        <div className="grid gap-1">
          <dt className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Asked</dt>
          <dd>{formatClub(question.createdAt, "MMMM d, yyyy")}</dd>
        </div>
        <div className="grid gap-1">
          <dt className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Answers</dt>
          <dd>
            {plural(question.answers.length, "answer")}
            {accepted && <span className="text-leaf-ink"> · one accepted</span>}
          </dd>
        </div>
        <div className="grid gap-1">
          <dt className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Last activity</dt>
          <dd><RelativeTime date={question.lastActivityAt} /></dd>
        </div>
      </dl>
    </section>
  );
}

export default async function Page({ params }: PageProps<"/qa/[questionId]">) {
  const { questionId } = await params;
  const { user, question } = await load(questionId);
  if (!question) notFound();
  const canPost = can(user, "content.post");
  const count = question.answers.length;
  const hasFooter = !question.removed && (!question.isOwn || question.canModerate);

  return (
    <>
      {question.removed ? (
        <PageHeader
          size="compact"
          title="This question was removed"
          description="The member who asked removed it. Classmates' answers stay below so everyone can still learn from them."
          emoji="thought-balloon"
          tone="ink"
          breadcrumb={[{ label: "Q&A", href: "/qa" }, { label: "Removed question" }]}
        />
      ) : (
        <PageHeader
          size="compact"
          title={question.title}
          emoji="red-question-mark"
          tone="sky"
          breadcrumb={[{ label: "Q&A", href: "/qa" }, { label: "Question" }]}
          actions={
            question.isOwn && (
              <>
                {question.canEdit && (
                  <Button asChild variant="outline" size="lg">
                    <Link href={`/qa/${question.id}/edit`}>
                      <Pencil aria-hidden data-icon="inline-start" />
                      Edit
                    </Link>
                  </Button>
                )}
                <DeleteQuestionButton questionId={question.id} keepsAnswers={question.answeredByOthers} />
              </>
            )
          }
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
            <UserChip user={question.author} size="sm" />
            <AuthorRoleBadge role={question.author.role} />
            <span>
              asked <RelativeTime date={question.createdAt} />
              {question.editedAt && <> · edited <RelativeTime date={question.editedAt} /></>}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {question.status !== "published" && <StatusBadge status={question.status} />}
            {question.askAdvisor && <AdvisorMarker />}
            {question.tags.map((tag) => <TagPill key={tag} tag={tag} href={qaListHref({ tag })} />)}
          </div>
        </PageHeader>
      )}

      <StatusBanner question={question} />
      <PostingNotice user={user} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <div className="min-w-0">
          {!question.removed && (
            <article aria-label="Question details" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
              {question.body ? (
                <Markdown source={question.body} className="break-words" />
              ) : (
                <p className="text-sm text-muted-foreground italic">No extra details — the title says it all.</p>
              )}
              <FilterFlags flags={question.flags} own={question.isOwn} className="mt-4" />
              {hasFooter && (
                <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
                  {!question.isOwn && <ReportButton targetType={QA_QUESTION_TYPE} targetId={question.id} noun="question" />}
                  {question.canModerate && <ModerateButtons type={QA_QUESTION_TYPE} id={question.id} status={question.status} noun="question" version={contentVersion(question.title, question.body)} />}
                </div>
              )}
            </article>
          )}

          <Section
            id="answers"
            title={count ? plural(count, "answer") : "Answers"}
            description={count > 1 ? "Accepted first, then the ones members found most helpful." : undefined}
            className={question.removed ? undefined : "mt-10"}
          >
            {count > 0 ? (
              <ol className="grid gap-4">
                {question.answers.map((answer) => (
                  <li key={answer.id}>
                    <AnswerCard answer={answer} questionId={question.id} canPost={canPost} />
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState
                size="sm"
                emoji="speech-balloon"
                tone="sky"
                level={3}
                title="No answers yet"
                description={
                  question.isOwn
                    ? "Classmates can see your question once it's published. You'll get a notification when someone answers."
                    : "Be the first to help — even a partial answer or a good tip can get things moving."
                }
              />
            )}
          </Section>

          {question.canAnswer ? (
            <Section
              id="answer-form"
              title={question.isOwn ? "Add an answer" : "Share what you know"}
              description={
                question.isOwn
                  ? "Figured it out, or want to add context for helpers? Post it here."
                  : "Kind, clear answers help the whole club. The asker gets a notification."
              }
              className="mt-10"
            >
              <div className="rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:p-5">
                <AnswerForm questionId={question.id} draftId={crypto.randomUUID()} isAsker={question.isOwn} />
              </div>
            </Section>
          ) : (
            !question.removed &&
            question.status !== "published" && (
              <p id="answer-form" className="mt-8 rounded-xl border border-dashed border-border bg-card/40 p-5 text-center text-sm text-muted-foreground">
                Answers open once a moderator approves this question.
              </p>
            )
          )}
        </div>

        <aside aria-label="Question info" className="grid gap-4 lg:sticky lg:top-20">
          <AboutCard question={question} />
          {question.askAdvisor && !question.removed && (
            <section aria-labelledby="qa-advisor-note" className="rounded-xl bg-teal-soft/60 p-5 ring-1 ring-teal/20">
              <h2 id="qa-advisor-note" className="flex items-center gap-2 font-display text-base font-semibold text-teal-ink">
                <GraduationCap aria-hidden className="size-5" />
                Asked the advisor
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-teal-ink/90">
                {CLUB.advisor.name} was notified about this question. Everyone is still welcome to help.
              </p>
            </section>
          )}
          <section aria-labelledby="qa-answer-tips" className="rounded-xl bg-sky-soft/50 p-5 ring-1 ring-sky/25">
            <h2 id="qa-answer-tips" className="flex items-center gap-2 font-display text-base font-semibold text-sky-ink">
              <Emoji name="light-bulb" size={20} decorative />
              Answering well
            </h2>
            <ul className="mt-3 grid gap-2 text-sm leading-relaxed">
              {TIPS.map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-sky" />
                  {tip}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
