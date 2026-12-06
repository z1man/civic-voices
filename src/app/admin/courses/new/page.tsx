import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { CourseForm } from "@/modules/learn/components/course-form";
import { listManagedCourses } from "@/modules/learn/queries";

export const metadata: Metadata = { title: "New course" };

export default async function NewCoursePage() {
  const viewer = await requireUser();
  if (!can(viewer, "courses.manage")) notFound();
  const courses = await listManagedCourses(viewer);
  return (
    <>
      <PageHeader title="Start a new chapter" description="Create the course draft first. Add lessons and publish them before making the course available."
        emoji="memo" tone="teal" breadcrumb={[{ label: "Course studio", href: "/admin/courses" }, { label: "New course" }]} />
      <div className="max-w-3xl"><CourseForm position={Math.min(10000, Math.max(0, ...courses.map((course) => course.position)) + 1)} /></div>
    </>
  );
}
