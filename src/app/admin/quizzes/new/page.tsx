import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { QuizEditor } from "@/modules/practice/components/quiz-editor";

export const metadata: Metadata = { title: "Create a quiz" };

export default async function Page() {
  const viewer = await requireUser();
  if (!can(viewer, "quizzes.manage")) notFound();
  return (
    <>
      <PageHeader title="Build a little curiosity." description="Use original questions, clear explanations, and reliable sources for factual claims."
        emoji="light-bulb" tone="sky" breadcrumb={[{ label: "Quiz studio", href: "/admin/quizzes" }, { label: "Create quiz" }]} />
      <QuizEditor allowed={can(viewer, "content.post")} />
    </>
  );
}
