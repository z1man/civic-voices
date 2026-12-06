import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { requireUser } from "@/lib/auth/session";
import { clubDayKey } from "@/lib/time";
import { QuizPlayer } from "@/modules/practice/components/quiz-player";
import { getAttempt } from "@/modules/practice/queries";

export const metadata: Metadata = { title: "My practice run" };

export default async function Page({ params }: PageProps<"/practice/attempt/[attemptId]">) {
  const viewer = await requireUser();
  const { attemptId } = await params;
  const attempt = await getAttempt(viewer, attemptId);
  if (!attempt) notFound();
  return (
    <>
      <PageHeader title={attempt.title} eyebrow={attempt.mode === "daily" ? "Daily challenge" : "Your practice"}
        description={attempt.completedAt ? "A private record of what you tried and what you learned." : "One question at a time. An answer is a starting point, not a label."}
        emoji="clipboard" tone="sky" breadcrumb={[{ label: "Practice", href: "/practice" }, { label: attempt.completedAt ? "My results" : "Practice run" }]} />
      {attempt.mode === "daily" && !attempt.completedAt && attempt.dayKey !== clubDayKey() && (
        <p className="mb-6 rounded-xl bg-sun-soft p-4 text-sm">This challenge is from an earlier club day. You can still finish it for practice credit; today&apos;s daily bonus belongs to today&apos;s challenge.</p>
      )}
      <QuizPlayer initial={attempt} />
    </>
  );
}
