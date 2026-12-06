import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { QuizEditor } from "@/modules/practice/components/quiz-editor";
import { getQuizForEditor } from "@/modules/practice/queries";

export const metadata: Metadata = { title: "Edit quiz" };

export default async function Page({ params }: PageProps<"/admin/quizzes/[quizId]">) {
  const viewer = await requireUser();
  if (!can(viewer, "quizzes.manage")) notFound();
  const { quizId } = await params;
  const quiz = await getQuizForEditor(viewer, quizId);
  if (!quiz) notFound();
  return (
    <>
      <PageHeader title={quiz.title} eyebrow={quiz.published ? "Published quiz" : "Staff draft"} emoji={quiz.emoji} tone="sky"
        description="Existing runs keep their original questions. Your changes apply to new practice runs and live rooms."
        breadcrumb={[{ label: "Quiz studio", href: "/admin/quizzes" }, { label: "Edit quiz" }]}
        actions={quiz.published && <Button asChild variant="outline"><Link href={`/practice/${quiz.slug}`}>View published quiz</Link></Button>} />
      <QuizEditor initial={quiz} allowed={can(viewer, "content.post")} />
    </>
  );
}
