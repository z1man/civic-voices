import { LockKeyhole } from "lucide-react";
import { PUBLIC_COURSE_LOCKED } from "../constants";

/** Tops the course and lesson editors when a leader opens a course that is on the public website. */
export function PublicCourseNote() {
  return (
    <div role="note" className="mb-6 flex items-start gap-3 rounded-xl bg-sky-soft px-4 py-3.5 text-sm ring-1 ring-sky/40">
      <LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0 text-sky-ink" />
      <p>{PUBLIC_COURSE_LOCKED}</p>
    </div>
  );
}
