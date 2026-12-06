import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Eye, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { CourseForm } from "@/modules/learn/components/course-form";
import { PublicationBadge } from "@/modules/learn/components/publication-badge";
import { PublicationControl } from "@/modules/learn/components/publication-control";
import { getManagedCourse } from "@/modules/learn/queries";

export const metadata: Metadata = { title: "Edit course" };

export default async function EditCoursePage({ params }: PageProps<"/admin/courses/[courseId]">) {
  const viewer = await requireUser();
  if (!can(viewer, "courses.manage")) notFound();
  const { courseId } = await params;
  const data = await getManagedCourse(viewer, courseId);
  if (!data) notFound();
  const { course, lessons } = data;
  return (
    <>
      <PageHeader title={course.title} description="Keep the promise clear, the lessons practical, and the feedback kind."
        emoji={course.emoji} tone={course.tone} breadcrumb={[{ label: "Course studio", href: "/admin/courses" }, { label: course.title }]}
        actions={<Button asChild variant="outline"><Link href={`/learn/${course.slug}`}><Eye aria-hidden />Preview course</Link></Button>} />
      <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-10">
          <Section id="edit-lessons" title="The lesson path" description="Positions set the reading order. Draft lessons remain hidden even in a published course."
            actions={<Button asChild><Link href={`/admin/courses/${course.id}/lessons/new`}><Plus aria-hidden />Add lesson</Link></Button>}>
            {lessons.length ? <ol className="space-y-3">{lessons.map((lesson) => (
              <li key={lesson.id}>
                <Link href={`/admin/courses/${course.id}/lessons/${lesson.id}`}
                  className="group flex items-start gap-3 rounded-xl border border-border bg-card p-4 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold tabular-nums">{lesson.position}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-lg font-semibold group-hover:text-primary">{lesson.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{lesson.summary}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2"><PublicationBadge status={lesson.status} /><span className="text-xs text-muted-foreground">{lesson.minutes} min</span></div>
                  </div>
                  <ArrowRight aria-hidden className="mt-2 size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}</ol> : <EmptyState title="Give this course its first lesson" description="Add the reading, a practical activity, and three knowledge checks. New lessons start as drafts."
              emoji="open-book" size="sm" level={3} action={<Button asChild><Link href={`/admin/courses/${course.id}/lessons/new`}>Create a lesson</Link></Button>} />}
          </Section>
          <CourseForm key={course.id} course={course} />
        </div>
        <aside className="min-w-0 xl:sticky xl:top-24">
          <PublicationControl courseId={course.id} status={course.status} />
          <p className="mt-4 px-1 text-xs leading-relaxed text-muted-foreground">Publish at least one lesson first. Curriculum edits are audited; saved learning records and rewards are never reset.</p>
        </aside>
      </div>
    </>
  );
}
