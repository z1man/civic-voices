import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { canListCourses, isOnPublicWebsite } from "@/modules/learn/access";
import { LessonForm } from "@/modules/learn/components/lesson-form";
import { PublicCourseNote } from "@/modules/learn/components/public-course-note";
import { getManagedCourse } from "@/modules/learn/queries";

export const metadata: Metadata = { title: "New lesson" };

export default async function NewLessonPage({ params }: PageProps<"/admin/courses/[courseId]/lessons/new">) {
  const viewer = await requireUser();
  if (!can(viewer, "courses.manage")) notFound();
  const { courseId } = await params;
  const data = await getManagedCourse(viewer, courseId);
  if (!data) notFound();
  return (
    <>
      <PageHeader title="One lesson. One useful idea." description={`Add a new chapter to ${data.course.title}. The lesson stays a draft until you publish it.`}
        emoji={data.course.emoji} tone={data.course.tone}
        breadcrumb={[{ label: "Course studio", href: "/admin/courses" }, { label: data.course.title, href: `/admin/courses/${courseId}` }, { label: "New lesson" }]} />
      {isOnPublicWebsite(data.course) && !canListCourses(viewer) && <PublicCourseNote />}
      <div className="max-w-3xl"><LessonForm courseId={courseId} position={Math.min(10000, Math.max(0, ...data.lessons.map((lesson) => lesson.position)) + 1)} /></div>
    </>
  );
}
