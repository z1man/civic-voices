"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, LockOpen, Send, Trash2 } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { MarkdownEditor } from "@/components/shared/markdown-editor";
import { Button } from "@/components/ui/button";
import { NativeSelectOption } from "@/components/ui/native-select";
import { formatDay } from "@/lib/dates";
import { plural } from "@/lib/text";
import { ASSIGNMENT_KIND_META, ASSIGNMENT_KINDS, CLASS_LIMITS, type AssignmentKind, type AssignmentStatus, type ClassStatus } from "../../constants";
import {
  createAssignmentAction,
  deleteAssignmentAction,
  setAssignmentStatusAction,
  updateAssignmentAction,
  type CreatedState,
  type SavedState,
} from "../actions";
import type { SessionOption } from "../queries";
import { BusyButton, CheckField, FormCard, SelectField, TextField, useSaved } from "./form";

export type AssignmentValues = {
  id: string;
  title: string;
  instructions: string;
  kind: AssignmentKind;
  points: number | null;
  dueDate: string;
  dueTime: string;
  allowLate: boolean;
  allowResubmit: boolean;
  sessionId: string | null;
  status: AssignmentStatus;
};

/** Which session something belongs to (materials use it too). */
export function SessionSelect({ sessions, defaultValue, error, none }: { sessions: SessionOption[]; defaultValue: string | null; error?: string; none: string }) {
  return (
    <SelectField label="Session" optional name="sessionId" defaultValue={defaultValue ?? ""} error={error}>
      <NativeSelectOption value="">{none}</NativeSelectOption>
      {sessions.map((session) => (
        <NativeSelectOption key={session.id} value={session.id}>
          {formatDay(session.startsAt)} · {session.title}
          {session.cancelled ? " (cancelled)" : ""}
        </NativeSelectOption>
      ))}
    </SelectField>
  );
}

function AssignmentFields({
  values,
  sessions,
  sessionId,
  state,
}: {
  values?: AssignmentValues;
  sessions: SessionOption[];
  sessionId: string | null;
  state: CreatedState | SavedState;
}) {
  const error = (field: string) => getFieldError(state, field);
  const [due, setDue] = useState(values?.dueDate ?? "");
  return (
    <div className="grid items-start gap-5 @4xl:grid-cols-12">
      <div className="grid min-w-0 gap-5 @4xl:col-span-8">
        <FormCard title="What to do" level="h3">
          <TextField
            label="Title"
            name="title"
            required
            maxLength={CLASS_LIMITS.assignmentTitle}
            defaultValue={values?.title}
            placeholder="e.g. Two-minute persuasive talk"
            error={error("title")}
          />
          <MarkdownEditor
            name="instructions"
            label="Instructions"
            rows={10}
            maxLength={CLASS_LIMITS.instructions}
            defaultValue={values?.instructions}
            placeholder={"What to write, record, or read\n\nHow long it should be\n\nWhat you'll look for"}
            helperText="Say what good work looks like. Students can write their answer here or add a link to a document."
            error={error("instructions")}
          />
        </FormCard>
      </div>
      <div className="grid min-w-0 gap-5 @4xl:col-span-4">
        <FormCard title="Details" level="h3">
          <SelectField label="Kind of work" name="kind" defaultValue={values?.kind ?? "writing"} error={error("kind")}>
            {ASSIGNMENT_KINDS.map((kind) => (
              <NativeSelectOption key={kind} value={kind}>
                {ASSIGNMENT_KIND_META[kind].label}
              </NativeSelectOption>
            ))}
          </SelectField>
          <TextField
            label="Points"
            optional
            name="points"
            type="number"
            inputMode="numeric"
            min={1}
            max={CLASS_LIMITS.points}
            defaultValue={values ? (values.points ?? "") : "10"}
            hint="Leave it empty for feedback without a score."
            error={error("points")}
          />
          <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-1">
            <TextField label="Due date" optional name="dueDate" type="date" value={due} onChange={(event) => setDue(event.target.value)} error={error("dueDate")} />
            <TextField label="Time" name="dueTime" type="time" step={300} disabled={!due} defaultValue={values?.dueTime ?? "23:59"} error={error("dueTime")} />
          </div>
          <SessionSelect sessions={sessions} defaultValue={values ? values.sessionId : sessionId} error={error("sessionId")} none="Not tied to a session" />
        </FormCard>
        <FormCard title="Rules" level="h3">
          <CheckField
            name="allowLate"
            defaultChecked={values?.allowLate ?? true}
            label="Accept late work"
            hint="Work turned in after the due date is marked late. Otherwise the assignment stops taking work then."
          />
          <CheckField
            name="allowResubmit"
            defaultChecked={values?.allowResubmit ?? true}
            label="Allow revisions"
            hint="After you return work, students can improve it and turn it in again."
          />
        </FormCard>
      </div>
    </div>
  );
}

const failure = (state: CreatedState | SavedState) => (state && !state.ok ? state : null);

export function NewAssignmentForm({
  classId,
  classStatus,
  students,
  sessions,
  sessionId,
}: {
  classId: string;
  classStatus: ClassStatus;
  students: number;
  sessions: SessionOption[];
  sessionId: string | null;
}) {
  const router = useRouter();
  const { state, pending, formProps } = useActionForm<CreatedState>(createAssignmentAction, null);
  const open = useCallback(({ id }: { id: string }) => router.push(`/admin/classes/${classId}/assignments/${id}`), [router, classId]);
  useSaved(state, open);
  // Which button was pressed: written straight into the form, because it is read right after the click.
  const publish = useRef<HTMLInputElement>(null);
  function choose(value: "" | "on") {
    if (publish.current) publish.current.value = value;
  }
  return (
    <form {...formProps} noValidate className="grid gap-5">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="publish" defaultValue="" ref={publish} />
      <AssignmentFields sessions={sessions} sessionId={sessionId} state={state} />
      <FormMessage result={failure(state)} />
      <div className="flex flex-wrap items-center gap-3">
        <BusyButton type="submit" size="lg" busy={pending} onClick={() => choose("on")}>
          Publish assignment
        </BusyButton>
        <Button type="submit" variant="outline" size="lg" disabled={pending} onClick={() => choose("")}>
          Save as draft
        </Button>
        <p className="text-sm text-muted-foreground">
          {classStatus === "draft"
            ? "Students see published assignments once the class is published too."
            : students > 0
              ? `Publishing notifies ${plural(students, "student")}. A draft stays between teachers.`
              : "A draft stays between teachers."}
        </p>
      </div>
    </form>
  );
}

export function EditAssignmentForm({ classId, classStatus, values, sessions }: { classId: string; classStatus: ClassStatus; values: AssignmentValues; sessions: SessionOption[] }) {
  const router = useRouter();
  const back = `/admin/classes/${classId}/assignments/${values.id}`;
  const { state, pending, formProps } = useActionForm<SavedState>(updateAssignmentAction, null);
  const done = useCallback(() => router.push(back), [router, back]);
  useSaved(state, done);
  return (
    <form {...formProps} noValidate className="grid gap-5">
      <input type="hidden" name="classId" value={classId} />
      <input type="hidden" name="assignmentId" value={values.id} />
      <AssignmentFields values={values} sessions={sessions} sessionId={null} state={state} />
      <FormMessage result={failure(state)} />
      <div className="flex flex-wrap items-center gap-3">
        <BusyButton type="submit" size="lg" busy={pending} busyLabel="Saving…">
          Save assignment
        </BusyButton>
        <Button asChild variant="ghost" size="lg">
          <Link href={back}>Cancel</Link>
        </Button>
        {values.status === "published" && (
          <p className="text-sm text-muted-foreground">
            {classStatus === "draft" ? "Students see it once the class is published too." : "Students see changes right away, and are notified if the due date moves."}
          </p>
        )}
      </div>
    </form>
  );
}

export type AssignmentActionsProps = {
  classId: string;
  assignmentId: string;
  title: string;
  status: AssignmentStatus;
  classStatus: ClassStatus;
  students: number;
  waiting: number;
  started: number;
  hasTurnedInWork: boolean;
};

/** Publish, close or reopen, each with what it means for students. */
export function AssignmentStatusButton({ classId, assignmentId, title, status, classStatus, students, waiting }: AssignmentActionsProps) {
  if (status === "draft") {
    return (
      <ConfirmDialog
        title={`Publish “${title}”?`}
        description={
          classStatus === "draft"
            ? "Students see it as soon as the class itself is published. A published assignment can't go back to being a draft."
            : `The class can see it right away${students > 0 ? `, and ${plural(students, "student")} ${students === 1 ? "gets" : "get"} a notification` : ""}. A published assignment can't go back to being a draft, but you can close it.`
        }
        confirmLabel="Publish assignment"
        onConfirm={() => setAssignmentStatusAction(classId, assignmentId, "published")}
        trigger={
          <Button type="button">
            <Send aria-hidden data-icon="inline-start" />
            Publish assignment
          </Button>
        }
      />
    );
  }
  if (status === "published") {
    return (
      <ConfirmDialog
        title={`Close “${title}”?`}
        description={`Students can still see it, but can't turn anything in or take work back.${waiting > 0 ? ` You can still grade the ${plural(waiting, "piece")} of work that ${waiting === 1 ? "is" : "are"} waiting.` : ""} You can reopen it later.`}
        confirmLabel="Close assignment"
        onConfirm={() => setAssignmentStatusAction(classId, assignmentId, "closed")}
        trigger={
          <Button type="button" variant="outline">
            <Lock aria-hidden data-icon="inline-start" />
            Close assignment
          </Button>
        }
      />
    );
  }
  return (
    <ConfirmDialog
      title={`Reopen “${title}”?`}
      description="Students can turn in work again. They don't get a notification, so tell them if they should."
      confirmLabel="Reopen assignment"
      onConfirm={() => setAssignmentStatusAction(classId, assignmentId, "published")}
      trigger={
        <Button type="button" variant="outline">
          <LockOpen aria-hidden data-icon="inline-start" />
          Reopen assignment
        </Button>
      }
    />
  );
}

export function DeleteAssignmentButton({ classId, assignmentId, title, started, hasTurnedInWork }: AssignmentActionsProps) {
  if (hasTurnedInWork) return <p className="text-sm text-muted-foreground">Students have turned in work, so this assignment can&apos;t be deleted. Close it instead.</p>;
  return (
    <ConfirmDialog
      destructive
      title={`Delete “${title}”?`}
      description={`Nobody has turned anything in.${started > 0 ? ` ${plural(started, "student has", "students have")} started a private draft, which is deleted too.` : ""} This can't be undone.`}
      confirmLabel="Delete assignment"
      onConfirm={() => deleteAssignmentAction(classId, assignmentId)}
      trigger={
        <Button type="button" variant="ghost" size="sm" className="-ml-2.5 text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 aria-hidden data-icon="inline-start" />
          Delete assignment
        </Button>
      }
    />
  );
}
