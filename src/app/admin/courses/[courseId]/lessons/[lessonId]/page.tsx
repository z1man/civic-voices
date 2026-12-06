import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Eye } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { LessonForm } from "@/modules/learn/components/lesson-form";
import { PublicationControl } from "@/modules/learn/components/publication-control";
import { getManagedCourse, getManagedLesson } from "@/modules/learn/queries";

export const metadata: Metadata = { title: "Edit lesson" };

export default async function EditLessonPage({ params }: PageProps<"/admin/courses/[courseId]/lessons/[lessonId]">) {
  const viewer = await requireUser();
  if (!can(viewer, "courses.manage")) notFound();
  const { courseId, lessonId } = await params;
  const [data, lesson] = await Promise.all([getManagedCourse(viewer, courseId), getManagedLesson(viewer, courseId, lessonId)]);
  if (!data || !lesson) notFound();
  return (
    <>
      <PageHeader title={lesson.title} description="Make it clear. Make it useful. Give every answer an explanation."
        tone={data.course.tone} emoji={data.course.emoji}
        breadcrumb={[{ label: "Course studio", href: "/admin/courses" }, { label: data.course.title, href: `/admin/courses/${courseId}` }, { label: lesson.title }]}
        actions={<Button asChild variant="outline"><Link href={`/learn/${data.course.slug}/${lesson.slug}`}><Eye aria-hidden />Preview lesson</Link></Button>} />
      <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0"><LessonForm key={lesson.id} courseId={courseId} lesson={lesson} /></div>
        <aside className="min-w-0 xl:sticky xl:top-24">
          <PublicationControl courseId={courseId} lessonId={lessonId} status={lesson.status} />
          <p className="mt-4 px-1 text-xs leading-relaxed text-muted-foreground">
            Edition {lesson.revision}. Saved edits create a new edition. Learners who already completed this lesson keep their original score, feedback, and completion date.
          </p>
        </aside>
      </div>
    </>
  );
}
