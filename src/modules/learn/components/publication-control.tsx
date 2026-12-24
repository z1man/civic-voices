"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { Eye, EyeOff, Globe, LockKeyhole } from "lucide-react";
import { FormMessage } from "@/components/shared/form-message";
import { SubmitButton } from "@/components/shared/submit-button";
import { keepForm } from "@/lib/actions";
import { setCoursePublicationAction, setLessonPublicationAction } from "../actions";
import type { PublicationStatus } from "../types";
import { useShownVersion } from "./editor-version";

/** For courses on the public website: what people without an account see there (the pages behind `../public`). */
function PublicNote({ lesson, published }: { lesson: boolean; published: boolean }) {
  return (
    <p className="mt-4 flex items-start gap-2 rounded-lg bg-sky-soft p-3 text-sm text-sky-ink">
      <Globe aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        {lesson ? "While its course is published, it's also on the " : published ? "It's also on the " : "Once published, it's also on the "}
        <Link href="/courses" target="_blank" className="rounded-sm font-semibold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          public Courses page<span className="sr-only"> (opens in a new tab)</span>
        </Link>
        {lesson
          ? ". There, everyone can read the whole first lesson, and see the title, summary, and length of the others."
          : ". There, everyone can see the outline and read the whole first lesson."}
      </span>
    </p>
  );
}

export function PublicationControl({ courseId, lessonId, status, publicListed, cannotPublish, takeDownNote }: {
  courseId: string; lessonId?: string; status: PublicationStatus;
  /** The advisor put the course on the public website (`PublicListingControl`). */
  publicListed: boolean;
  /** Why this has to wait for the advisor. Taking something down never does. */
  cannotPublish?: string;
  /** What else happens when this moves to draft. */
  takeDownNote?: string;
}) {
  const version = useShownVersion();
  const published = status === "published";
  const next = published ? "draft" : "published";
  const action = lessonId
    ? setLessonPublicationAction.bind(null, courseId, lessonId, next, version)
    : setCoursePublicationAction.bind(null, courseId, next, version);
  const [state, submit] = useActionState(keepForm(action), null);
  const noun = lessonId ? "lesson" : "course";
  const id = useId();
  const blocked = published ? undefined : cannotPublish;
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <h2 className="font-display text-xl font-semibold">Publication</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {published
          ? `This ${noun} is published and open to members${lessonId ? " when its course is published too" : ""}. Saved edits are visible immediately.`
          : `This ${noun} is a draft, visible only to course managers. Publishing opens it to members${lessonId ? " once its course is published too" : ""}.`}
      </p>
      {publicListed && <PublicNote lesson={!!lessonId} published={published} />}
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Save your edits before publishing. Moving content to draft never resets a learner’s saved completion.</p>
      {published && takeDownNote && <p className="mt-3 text-sm">{takeDownNote}</p>}
      {blocked && (
        <p id={`${id}-blocked`} className="mt-3 flex items-start gap-2 text-sm font-medium">
          <LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span>{blocked}</span>
        </p>
      )}
      <form action={submit} className="mt-4 space-y-3">
        <SubmitButton variant={published ? "outline" : "default"} pendingLabel="Updating publication…"
          disabled={!!blocked} aria-describedby={blocked ? `${id}-blocked` : undefined}>
          {published ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          {published ? `Move ${noun} to draft` : `Publish ${noun}`}
        </SubmitButton>
        <FormMessage result={state} />
      </form>
    </div>
  );
}
