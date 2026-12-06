import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { listEditorQuizzes } from "@/modules/practice/queries";
import { CATEGORY_LABELS } from "@/modules/practice/types";

export const metadata: Metadata = { title: "Quiz studio" };

export default async function Page() {
  const viewer = await requireUser();
  if (!can(viewer, "quizzes.manage")) notFound();
  const quizzes = await listEditorQuizzes(viewer);
  return (
    <>
      <PageHeader title="Good questions open doors." eyebrow="Quiz studio" emoji="clipboard" tone="sky"
        description="Build clear, encouraging questions for practice and live meetings. Published quizzes appear in the member library."
        actions={can(viewer, "content.post") && <Button asChild><Link href="/admin/quizzes/new"><Plus aria-hidden />Create quiz</Link></Button>} />
      {quizzes.length === 0 ? <EmptyState title="Start with one good question" emoji="light-bulb" description="Create your first quiz, or seed the prepared club question banks."
        action={can(viewer, "content.post") && <Button asChild><Link href="/admin/quizzes/new">Create a quiz</Link></Button>} /> : (
        <div className="divide-y divide-border overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-border">
          {quizzes.map((quiz) => (
            <Link key={quiz.id} href={`/admin/quizzes/${quiz.id}`} className="flex flex-col gap-3 p-5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between">
              <div><h2 className="font-display text-xl">{quiz.title}</h2><p className="mt-1 text-sm text-muted-foreground">{CATEGORY_LABELS[quiz.category]} · {quiz.questionCount} questions</p></div>
              <Badge variant={quiz.published ? "secondary" : "outline"}>{quiz.published ? "Published" : "Draft"}</Badge>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
