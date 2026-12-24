import Link from "next/link";
import { ArrowRight, Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { CertificateSeal } from "./certificate-seal";

/** Closes a finished course: what was done, and the certificate. */
export function CourseCompleteCard({ course, lessonCount, completedAt }: {
  course: { title: string; slug: string };
  lessonCount: number;
  /** Null when the last open lesson was hidden: opening the certificate records the completion. */
  completedAt: Date | null;
}) {
  return (
    <section aria-labelledby="course-complete-title" className="relative isolate overflow-hidden rounded-2xl bg-midnight px-6 py-7 text-paper shadow-md ring-1 ring-white/10 sm:px-8 sm:py-8">
      <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 -z-10 opacity-60 [--pattern-color:rgb(247_245_239/0.18)]" />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
        <CertificateSeal className="size-20 [--seal:#1f4d68] sm:order-last sm:size-28" />
        <div className="min-w-0 flex-1">
          <h2 id="course-complete-title" className="font-display text-2xl font-semibold sm:text-[1.75rem]">Course complete</h2>
          <p className="mt-2.5 leading-relaxed text-paper/80">
            You finished {lessonCount === 1 ? "" : `all ${plural(lessonCount, "lesson")} of `}<span className="font-semibold text-paper">{course.title}</span>
            {completedAt && ` on ${formatClub(completedAt, "MMMM d, yyyy")}`}. Your certificate is ready to print or save.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button asChild size="lg" className="bg-sun text-on-sun hover:bg-sun/85 focus-visible:ring-sun/60">
              <Link href={`/learn/${course.slug}/certificate`}><Award aria-hidden data-icon="inline-start" />View your certificate</Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-paper hover:bg-white/10 hover:text-paper focus-visible:ring-paper/50 dark:hover:bg-white/10">
              <Link href="/learn">Find your next course<ArrowRight aria-hidden data-icon="inline-end" /></Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
