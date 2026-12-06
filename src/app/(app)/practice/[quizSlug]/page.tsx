import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock3, LockKeyhole } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { StartQuizButton } from "@/modules/practice/components/start-button";
import { getQuizSummary } from "@/modules/practice/queries";
import { CATEGORY_LABELS, DIFFICULTY_LABELS } from "@/modules/practice/types";

export const metadata: Metadata = { title: "Practice quiz" };

export default async function Page({ params }: PageProps<"/practice/[quizSlug]">) {
  const viewer = await requireUser();
  const { quizSlug } = await params;
  const quiz = await getQuizSummary(viewer, quizSlug);
  if (!quiz) notFound();
  return (
    <>
      <PageHeader title={quiz.title} description={quiz.description} emoji={quiz.emoji} tone="sky"
        breadcrumb={[{ label: "Practice", href: "/practice" }, { label: quiz.title }]} />
      <div className="max-w-3xl rounded-2xl bg-card p-6 shadow-xs ring-1 ring-border sm:p-8">
        <div className="flex flex-wrap gap-2"><Badge variant="secondary">{CATEGORY_LABELS[quiz.category]}</Badge><Badge variant="outline">{DIFFICULTY_LABELS[quiz.difficulty]}</Badge></div>
        <h2 className="mt-6 font-display text-2xl">A little room to think</h2>
        <ul className="my-6 space-y-4 text-muted-foreground">
          <li className="flex items-start gap-3"><CheckCircle2 aria-hidden className="mt-0.5 size-5 shrink-0 text-leaf-ink" /><span>{quiz.questionCount} questions, with an explanation after each answer.</span></li>
          <li className="flex items-start gap-3"><Clock3 aria-hidden className="mt-0.5 size-5 shrink-0 text-sky-ink" /><span>No timer. Leave and return to finish the same run today.</span></li>
          <li className="flex items-start gap-3"><LockKeyhole aria-hidden className="mt-0.5 size-5 shrink-0" /><span>Your saved answers and scores stay in your private practice history.</span></li>
        </ul>
        {!can(viewer, "rewards.earn") && <p className="mb-5 rounded-lg bg-muted p-3 text-sm">Guests are welcome to practice. XP, coins, and badges are reserved for members.</p>}
        <div className="flex flex-wrap items-start gap-3">
          <StartQuizButton quizId={quiz.id} />
          <Button asChild size="lg" variant="outline"><Link href="/practice">Back to the library</Link></Button>
        </div>
      </div>
    </>
  );
}
