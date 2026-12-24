"use client";

import { useId, useOptimistic, useTransition } from "react";
import { LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { CLUB } from "@/config/club";
import { tryAction } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { setCourseListedAction } from "../actions";
import { useShownVersion } from "./editor-version";
import { AudienceBadge } from "./publication-badge";

/** Whether a course is on the public website. The advisor's switch saves at once; everyone else only sees the state. */
export function PublicListingControl({ courseId, listed, published, canChange }: {
  courseId: string; listed: boolean; published: boolean; canChange: boolean;
}) {
  const version = useShownVersion();
  const [shown, setShown] = useOptimistic(listed);
  const [pending, startTransition] = useTransition();
  const id = useId();

  function change(next: boolean) {
    startTransition(async () => {
      setShown(next);
      const result = await tryAction(setCourseListedAction(courseId, next, version));
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });
  }

  return (
    <div className="mt-4 rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <label htmlFor={id} className={cn("text-[0.9375rem] leading-snug font-semibold", canChange && "cursor-pointer")}>Show on the public website</label>
        <Switch id={id} checked={shown} onCheckedChange={change} disabled={!canChange || pending}
          aria-describedby={canChange ? `${id}-hint` : `${id}-hint ${id}-who`} className="mt-0.5" />
      </div>
      <p aria-live="polite" className="mt-2"><AudienceBadge listed={shown} /></p>
      <p id={`${id}-hint`} className="mt-3 text-sm text-muted-foreground">
        When this is on, everyone on the internet can read the outline and the whole first lesson.
        {!published && " It takes effect once the course is published."}
      </p>
      {!canChange && (
        <p id={`${id}-who`} className="mt-3 flex items-start gap-2 text-sm font-medium">
          <LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />Only {CLUB.advisor.name} can change this.
        </p>
      )}
    </div>
  );
}
