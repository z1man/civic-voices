import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { AudienceBadge, PublicationBadge } from "@/modules/learn/components/publication-badge";
import { listManagedCourses } from "@/modules/learn/queries";
import { PILLAR_LABELS } from "@/modules/learn/types";

export const metadata: Metadata = { title: "Manage courses" };

export default async function CoursesAdminPage() {
  const viewer = await requireUser();
  if (!can(viewer, "courses.manage")) notFound();
  const courses = await listManagedCourses(viewer);
  return (
    <>
      <PageHeader title="Course studio" eyebrow="Create a useful next step" emoji="books" tone="teal"
        description="Shape short lessons, write encouraging checks, and publish when you’re ready. Drafts stay private to course managers."
        actions={<Button asChild><Link href="/admin/courses/new"><Plus aria-hidden />New course</Link></Button>} />
      <Section id="managed-courses" title="Your curriculum" description="Manage content here. Individual learner answers and scores never appear in this studio.">
        {courses.length ? <div className="space-y-4">
          {courses.map((course) => (
            <Link key={course.id} href={`/admin/courses/${course.id}`}
              className="group flex flex-col gap-4 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3"><PublicationBadge status={course.status} /><AudienceBadge listed={course.publicListed} /><span className="text-xs text-muted-foreground">{PILLAR_LABELS[course.pillar]} · Position {course.position}</span></div>
                <h3 className="mt-3 font-display text-xl font-semibold group-hover:text-primary">{course.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{course.summary}</p>
                <p className="mt-3 text-xs text-muted-foreground">{course.publishedLessonCount} published / {course.lessonCount} lessons · Edited {formatClub(course.updatedAt, "MMM d, yyyy")}</p>
              </div>
              <span className="flex shrink-0 items-center gap-2 text-sm font-semibold text-primary">Open editor<ArrowRight aria-hidden className="size-4" /></span>
            </Link>
          ))}
        </div> : <EmptyState emoji="memo" title="Make room for a new idea" description="Create a course draft, add its lessons and checks, then publish the path for members."
          action={<Button asChild><Link href="/admin/courses/new">Create your first course</Link></Button>} />}
      </Section>
    </>
  );
}
