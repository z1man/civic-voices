import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, History, LockKeyhole, SlidersHorizontal } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Emoji } from "@/components/shared/emoji";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { PracticeHubWidget } from "@/modules/practice/components/hub-widget";
import { getDailyChallengeStatus, getPracticeSummary, listQuizzes } from "@/modules/practice/queries";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, QUIZ_CATEGORIES } from "@/modules/practice/types";

export const metadata: Metadata = { title: "Practice" };

export default async function Page({ searchParams }: PageProps<"/practice">) {
  const viewer = await requireUser();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const category = QUIZ_CATEGORIES.find((item) => item === params.category);
  const [quizzes, daily, summary] = await Promise.all([
    listQuizzes(viewer, { category, query }),
    getDailyChallengeStatus(viewer.id),
    getPracticeSummary(viewer.id),
  ]);
  return (
    <>
      <PageHeader title="Little practice. Lasting confidence." eyebrow="Learn by trying"
        description="Explore a question, make a choice, and discover why it matters. Your results stay private."
        emoji="bullseye" tone="sky" actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link href="/practice/history"><History aria-hidden />My history</Link></Button>
            {can(viewer, "quizzes.manage") && <Button asChild variant="outline"><Link href="/admin/quizzes"><SlidersHorizontal aria-hidden />Quiz studio</Link></Button>}
          </div>
        } />
      <div className="mb-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          ["Practice runs", summary.attemptsCompleted],
          ["Different quizzes", summary.quizzesCompleted],
          ["Daily challenges", summary.dailyChallengesCompleted],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-border">
            <p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 font-display text-3xl tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <PracticeHubWidget daily={daily} summary={summary} />
      <Section id="quiz-library" title="Find your next question" description="Choose a topic that sparks your curiosity." className="mt-10">
        <form className="mb-5 flex flex-col gap-3 sm:flex-row" method="get" action="/practice">
          <Input name="q" aria-label="Search quizzes" placeholder="Search quizzes" defaultValue={query} className="sm:max-w-sm" maxLength={100} />
          <NativeSelect name="category" aria-label="Filter by topic" defaultValue={category ?? "all"}>
            <NativeSelectOption value="all">All topics</NativeSelectOption>
            {QUIZ_CATEGORIES.map((item) => <NativeSelectOption key={item} value={item}>{CATEGORY_LABELS[item]}</NativeSelectOption>)}
          </NativeSelect>
          <Button type="submit" variant="secondary">Find quizzes</Button>
          {(query || category) && <Button asChild variant="ghost"><Link href="/practice">Clear filters</Link></Button>}
        </form>
        {quizzes.length === 0 ? <EmptyState title="No quizzes here yet" emoji="magnifying-glass-tilted-left"
          description={query || category ? "Try a different topic or a shorter search." : "Your club leaders are preparing the first questions. Check back soon."}
          action={(query || category) && <Button asChild variant="outline"><Link href="/practice">Browse all quizzes</Link></Button>} /> : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {quizzes.map((quiz) => (
              <Link key={quiz.id} href={`/practice/${quiz.slug}`} className="group flex min-w-0 flex-col rounded-2xl bg-card p-6 shadow-xs ring-1 ring-border transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring motion-reduce:transition-none">
                <div className="mb-5 flex items-center justify-between gap-3"><Emoji name={quiz.emoji} size={44} decorative /><Badge variant="secondary">{CATEGORY_LABELS[quiz.category]}</Badge></div>
                <h3 className="font-display text-xl group-hover:text-primary">{quiz.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{quiz.description}</p>
                <div className="mt-6 flex items-end justify-between gap-3">
                  <p className="text-xs leading-relaxed text-muted-foreground">{quiz.questionCount} questions<br />{DIFFICULTY_LABELS[quiz.difficulty]}</p>
                  <ArrowRight aria-hidden className="size-5 shrink-0 text-primary" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Section>
      <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground"><LockKeyhole aria-hidden className="size-4" />Practice is for progress. There is no public score ranking here.</p>
    </>
  );
}
