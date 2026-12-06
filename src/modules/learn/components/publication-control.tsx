"use client";

import { useActionState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { setCoursePublicationAction, setLessonPublicationAction } from "../actions";
import type { PublicationStatus } from "../types";

export function PublicationControl({ courseId, lessonId, status }: {
  courseId: string; lessonId?: string; status: PublicationStatus;
}) {
  const next = status === "published" ? "draft" : "published";
  const action = lessonId
    ? setLessonPublicationAction.bind(null, courseId, lessonId, next)
    : setCoursePublicationAction.bind(null, courseId, next);
  const [state, submit] = useActionState(action, null);
  const noun = lessonId ? "lesson" : "course";
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <h2 className="font-display text-xl font-semibold">Publication</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {status === "published"
          ? `This ${noun} is published${lessonId ? " when its course is published too" : ""}. Saved edits are visible immediately.`
          : `This ${noun} is a draft, visible only to course managers.`}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Save your edits before publishing. Moving content to draft never resets a learner’s saved completion.</p>
      <form action={submit} className="mt-4 space-y-3">
        <SubmitButton variant={status === "published" ? "outline" : "default"} pendingLabel="Updating publication…">
          {status === "published" ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          {status === "published" ? `Move ${noun} to draft` : `Publish ${noun}`}
        </SubmitButton>
        <FormMessage result={state} />
      </form>
    </div>
  );
}
