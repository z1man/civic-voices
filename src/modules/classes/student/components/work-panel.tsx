"use client";

import { useEffect, useRef, useState } from "react";
import { CircleAlert, Link2, Lock, PenLine, Undo2 } from "lucide-react";
import { celebrate } from "@/components/shared/celebrate";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Emoji } from "@/components/shared/emoji";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { BADGE_MAP } from "@/lib/badges/catalog";
import { formatDay } from "@/lib/dates";
import { rewardText } from "@/lib/reward-text";
import { formatClub } from "@/lib/time";
import type { AssignmentKind } from "../../constants";
import { takeBackWorkAction } from "../actions";
import type { TurnedIn } from "../mutations";
import type { MyWork } from "../queries";
import { workHeading } from "../service";
import { Notice, OutsideLink } from "./bits";
import { forgetStoredCopy } from "./device-copy";
import { Pill } from "./pills";
import { WorkEditor } from "./work-editor";

/** Shown once, right after turning in: it arrived, what happens next, and what it earned. */
function TurnedInBanner({ result }: { result: TurnedIn }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { late, attempt, badges } = result;
  const reward = rewardText(result);
  const earned = !!reward || badges.length > 0;

  useEffect(() => {
    heading.current?.focus();
    if (earned) void celebrate(badges.length > 0 ? "stars" : "burst");
  }, [earned, badges.length]);

  return (
    <div role="status" className="flex items-start gap-4 rounded-xl bg-leaf-soft p-5 ring-1 ring-leaf/30">
      <Emoji name={late ? "check-mark" : "party-popper"} size={44} decorative className="shrink-0 motion-safe:animate-pop" />
      <div className="min-w-0 space-y-1">
        <h3 ref={heading} tabIndex={-1} className="font-display text-xl font-semibold outline-none">
          {attempt > 1 ? "Your revision is turned in" : late ? "Turned in late" : "Turned in!"}
        </h3>
        <p className="text-sm text-muted-foreground">Your teacher can read it now. You can take it back until they return it.</p>
        {earned && (
          <ul aria-label="What you earned" className="flex flex-wrap gap-2 pt-2">
            {reward && (
              <li>
                <Pill tone="grape">{reward}</Pill>
              </li>
            )}
            {badges.map((badge) => (
              <li key={badge}>
                <Pill tone="sun">New badge: {BADGE_MAP[badge].name}</Pill>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export type WorkPanelProps = {
  classId: string;
  assignmentId: string;
  userId: string;
  kind: AssignmentKind;
  dueAt: Date | null;
  work: MyWork;
  /** Why this student can't turn in anything in this class (parent's permission, class ended). */
  blocked: { title: string; body: string } | null;
  today: string;
  /** The due date has passed (on the server, when the page was rendered). */
  pastDue: boolean;
  allowLate: boolean;
  /** The stored text, rendered on the server. */
  children: React.ReactNode;
};

/**
 * The student's side of an assignment: the editor while there is something to write, the work as it was handed in
 * otherwise. Taking work back or revising it opens the editor again.
 */
export function WorkPanel({ classId, assignmentId, userId, kind, dueAt, work, blocked, today, pastDue, allowLate, children }: WorkPanelProps) {
  const [turnedIn, setTurnedIn] = useState<TurnedIn | null>(null);
  // Which returned version the student chose to revise.
  const [revising, setRevising] = useState<number | null>(null);

  const { status, attempt, linkUrl, body, edit, takeBack } = work;
  const returned = status === "returned";
  const opened = work.revising || revising === attempt;
  // The page re-renders together with the answer; until it has, don't show the editor for work that is already in.
  const arriving = turnedIn !== null && turnedIn.attempt > attempt;
  const editing = !arriving && edit.ok && status !== "submitted" && (!returned || opened);

  useEffect(() => {
    if (!editing) forgetStoredCopy({ userId, assignmentId }, { body, linkUrl });
  }, [editing, userId, assignmentId, body, linkUrl]);

  const banner = turnedIn && (arriving || (status === "submitted" && turnedIn.attempt === attempt)) ? <TurnedInBanner result={turnedIn} /> : null;

  if (arriving) return <Section title="Your work">{banner}</Section>;
  if (editing) {
    return (
      <WorkEditor
        key={attempt}
        classId={classId}
        assignmentId={assignmentId}
        userId={userId}
        kind={kind}
        dueAt={dueAt}
        work={work}
        today={today}
        onTurnedIn={setTurnedIn}
        onClose={returned && !work.revising ? () => setRevising(null) : undefined}
      />
    );
  }

  const handedIn = status === "submitted" || returned;
  const empty = !body.trim() && !linkUrl;
  const takeBackWarning =
    work.keepsLate !== null || !dueAt
      ? ""
      : pastDue
        ? " The due date has passed, so turning it in again will mark it late."
        : allowLate
          ? ""
          : ` Do that before ${formatDay(dueAt, "long")} at ${formatClub(dueAt, "h:mm a")}: late work isn't accepted.`;

  return (
    <Section id="your-work" title="Your work" contentClassName="grid gap-4">
      {banner}
      {!handedIn && !edit.ok && (
        <Notice icon={blocked ? CircleAlert : Lock} kind={blocked ? "warning" : "quiet"} title={blocked?.title ?? "This can't be turned in anymore"}>
          {blocked?.body ?? edit.reason}
        </Notice>
      )}
      {!empty && (
        <article className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border/70 bg-muted/40 px-5 py-3 text-sm">
            <p className="font-medium">{workHeading(work)}</p>
            {handedIn && !work.revising && attempt > 1 && <Pill>Version {attempt}</Pill>}
          </header>
          <div className="grid gap-4 p-5">
            {linkUrl && (
              <p className="flex min-w-0 items-center gap-2 text-sm">
                <Link2 aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                <OutsideLink
                  href={linkUrl}
                  className="inline-flex min-w-0 items-center gap-1.5 rounded-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </p>
            )}
            {children}
          </div>
          {handedIn && (
            <footer className="flex flex-wrap items-center gap-3 border-t border-border/70 px-5 py-3 text-sm text-muted-foreground">
              {status === "submitted" ? (
                takeBack.ok ? (
                  <ConfirmDialog
                    title="Take your work back?"
                    description={`Your teacher can't read or grade it until you turn it in again.${takeBackWarning}`}
                    confirmLabel="Take it back"
                    cancelLabel="Leave it turned in"
                    onConfirm={() => takeBackWorkAction({ classId, assignmentId, account: userId })}
                    trigger={
                      <Button type="button" variant="outline">
                        <Undo2 aria-hidden data-icon="inline-start" />
                        Take it back
                      </Button>
                    }
                  />
                ) : (
                  <p>{takeBack.reason}</p>
                )
              ) : edit.ok ? (
                <Button type="button" onClick={() => setRevising(attempt)}>
                  <PenLine aria-hidden data-icon="inline-start" />
                  Revise and turn in again
                </Button>
              ) : (
                <p>{edit.reason}</p>
              )}
              {status === "submitted" && takeBack.ok && <p>Spotted a mistake? You can change it until your teacher returns it.</p>}
            </footer>
          )}
        </article>
      )}
    </Section>
  );
}
