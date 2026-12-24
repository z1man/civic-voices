"use server";

import "server-only";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { fail, ok, parseForm, UserFacingError, type ActionResult } from "@/lib/actions";
import { requireUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import { rateLimit } from "@/lib/rate-limit";
import { plural } from "@/lib/text";
import type { AttendanceStatus, ClassMemberRole } from "../constants";
import { ATTENDANCE_META } from "../constants";
import type { FlashKey } from "./constants";
import {
  addPerson,
  cancelSession,
  changeJoinCode,
  createAssignment,
  createClass,
  createMaterial,
  createSessions,
  deleteAssignment,
  deleteClass,
  deleteMaterial,
  deleteSession,
  deleteUpdate,
  editUpdate,
  gradeWork,
  markAttendance,
  markEveryonePresent,
  moveMaterial,
  pinUpdate,
  postUpdate,
  removePerson,
  restoreSession,
  setAssignmentStatus,
  setClassStatus,
  StaleWorkError,
  updateAssignment,
  updateClass,
  updateMaterial,
  updateSession,
  updateSessionNotes,
  type AttendanceChange,
  type GradeResult,
} from "./mutations";
import { searchPeople, type PersonMatch } from "./queries";
import { revalidateClasses } from "./revalidate";
import {
  createAssignmentSchema,
  createClassSchema,
  createMaterialSchema,
  editUpdateSchema,
  newSessionsSchema,
  postUpdateSchema,
  sessionDetailsSchema,
  sessionNotesSchema,
  updateAssignmentSchema,
  updateClassSchema,
  updateMaterialSchema,
} from "./validation";

/** Rate limits per teacher: [limit, window seconds]. Every service re-checks who may do what. */
const LIMITS = {
  create: [20, 60 * 60],
  post: [30, 60 * 60],
  edit: [240, 10 * 60],
  people: [120, 10 * 60],
  search: [240, 10 * 60],
  attendance: [900, 10 * 60],
  grade: [400, 10 * 60],
} as const satisfies Record<string, readonly [number, number]>;

async function perform<T>(scope: keyof typeof LIMITS, task: (actor: SessionUser) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  const actor = await requireUser();
  const [limit, windowSec] = LIMITS[scope];
  const rate = await rateLimit(`classes:${scope}:${actor.id}`, { limit, windowSec });
  if (!rate.ok) return fail(`You're going fast. Try again in ${rate.retryAfterSec}s.`);
  try {
    return await task(actor);
  } catch (error) {
    if (error instanceof UserFacingError) return fail(error.message);
    throw error;
  }
}

/** Check the form (for messages next to each field), save it, and refresh the pages that show it. */
async function submit<S extends z.ZodType, T>(
  scope: keyof typeof LIMITS,
  schema: S,
  form: FormData,
  save: (actor: SessionUser, data: z.infer<S>) => Promise<{ data: T; message: string }>,
): Promise<ActionResult<T>> {
  const parsed = parseForm(schema, form);
  if (!parsed.success) return parsed.result;
  return perform(scope, async (actor) => {
    const saved = await save(actor, parsed.data);
    revalidateClasses();
    return ok(saved.data, saved.message);
  });
}

const told = (count: number) => (count > 0 ? ` ${plural(count, "student")} notified.` : "");

/** Leave a page whose subject is gone; the next page shows the message once. */
function leaveFor(path: string, done: FlashKey): never {
  redirect(`${path}?done=${done}`);
}

// ---------------------------------------------------------------------------------------------
// The class
// ---------------------------------------------------------------------------------------------

export type CreatedState = ActionResult<{ id: string }> | null;
export type SavedState = ActionResult<{ saved: true }> | null;

export async function createClassAction(_previous: CreatedState, form: FormData): Promise<CreatedState> {
  return submit("create", createClassSchema, form, async (actor, data) => {
    const created = await createClass(actor, data);
    const added = created.materials > 0 ? ` ${plural(created.materials, "material")} added from the course.` : "";
    return { data: { id: created.id }, message: `Draft class created.${added}` };
  });
}

export async function updateClassAction(_previous: SavedState, form: FormData): Promise<SavedState> {
  return submit("edit", updateClassSchema, form, async (actor, data) => {
    await updateClass(actor, data);
    return { data: { saved: true }, message: "Class details saved." };
  });
}

export async function setClassStatusAction(classId: string, to: "active" | "archived"): Promise<ActionResult> {
  return perform("edit", async (actor) => {
    const result = await setClassStatus(actor, { classId, to });
    revalidateClasses();
    const message = to === "archived" ? "Class archived. It's read-only now." : result.from === "draft" ? `Class published.${told(result.notified)}` : "Class reopened.";
    return ok(undefined, message);
  });
}

export async function changeJoinCodeAction(classId: string): Promise<ActionResult> {
  return perform("edit", async (actor) => {
    await changeJoinCode(actor, { classId });
    revalidateClasses();
    return ok(undefined, "New code ready. The old one doesn't work anymore.");
  });
}

export async function deleteClassAction(classId: string, confirmTitle: string): Promise<ActionResult> {
  const result = await perform("edit", async (actor) => {
    await deleteClass(actor, { classId, confirmTitle });
    revalidateClasses();
    return ok(undefined);
  });
  if (result.ok) leaveFor("/admin/classes", "class-deleted");
  return result;
}

// ---------------------------------------------------------------------------------------------
// Class updates
// ---------------------------------------------------------------------------------------------

export async function postUpdateAction(_previous: SavedState, form: FormData): Promise<SavedState> {
  return submit("post", postUpdateSchema, form, async (actor, data) => {
    const { notified } = await postUpdate(actor, data);
    return { data: { saved: true }, message: `Update posted.${told(notified)}` };
  });
}

export async function editUpdateAction(_previous: SavedState, form: FormData): Promise<SavedState> {
  return submit("edit", editUpdateSchema, form, async (actor, data) => {
    await editUpdate(actor, data);
    return { data: { saved: true }, message: "Update saved." };
  });
}

export async function pinUpdateAction(classId: string, updateId: string, pinned: boolean): Promise<ActionResult> {
  return perform("edit", async (actor) => {
    await pinUpdate(actor, { classId, updateId, pinned });
    revalidateClasses();
    return ok(undefined, pinned ? "Pinned to the top of the class page." : "Unpinned.");
  });
}

export async function deleteUpdateAction(classId: string, updateId: string): Promise<ActionResult> {
  return perform("edit", async (actor) => {
    await deleteUpdate(actor, { classId, updateId });
    revalidateClasses();
    return ok(undefined, "Update deleted.");
  });
}

// ---------------------------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------------------------

export async function searchPeopleAction(classId: string, role: ClassMemberRole, query: string): Promise<ActionResult<PersonMatch[]>> {
  return perform("search", async (actor) => ok(await searchPeople(actor, { classId, role, query })));
}

export async function addPersonAction(classId: string, userId: string, role: ClassMemberRole): Promise<ActionResult> {
  return perform("people", async (actor) => {
    const added = await addPerson(actor, { classId, userId, role });
    revalidateClasses();
    const note = added.notified ? " They got a notification." : role === "student" ? " They'll hear about it when you publish the class." : "";
    return ok(undefined, `${added.displayName} is now ${role === "teacher" ? "a co-teacher" : "in the class"}.${note}`);
  });
}

export async function removePersonAction(classId: string, userId: string): Promise<ActionResult> {
  let left = false;
  const result = await perform("people", async (actor) => {
    const removed = await removePerson(actor, { classId, userId });
    left = removed.self;
    revalidateClasses();
    return ok(undefined, removed.role === "teacher" ? "Co-teacher removed." : "Student removed. Their work is kept.");
  });
  if (result.ok && left) leaveFor("/admin/classes", "class-left");
  return result;
}

// ---------------------------------------------------------------------------------------------
// Sessions & attendance
// ---------------------------------------------------------------------------------------------

export async function createSessionsAction(_previous: CreatedState, form: FormData): Promise<CreatedState> {
  return submit("edit", newSessionsSchema, form, async (actor, data) => {
    const { ids } = await createSessions(actor, data);
    return { data: { id: ids[0] }, message: ids.length === 1 ? "Session added." : `${ids.length} sessions added.` };
  });
}

export async function updateSessionAction(_previous: SavedState, form: FormData): Promise<SavedState> {
  return submit("edit", sessionDetailsSchema, form, async (actor, data) => {
    const { notified } = await updateSession(actor, data);
    return { data: { saved: true }, message: `Session saved.${told(notified)}` };
  });
}

export async function updateSessionNotesAction(_previous: SavedState, form: FormData): Promise<SavedState> {
  return submit("edit", sessionNotesSchema, form, async (actor, data) => {
    const { field } = await updateSessionNotes(actor, data);
    return { data: { saved: true }, message: field === "plan" ? "Plan saved." : "Recap saved." };
  });
}

export async function cancelSessionAction(classId: string, sessionId: string, reason: string): Promise<ActionResult> {
  return perform("edit", async (actor) => {
    const { notified } = await cancelSession(actor, { classId, sessionId, reason });
    revalidateClasses();
    return ok(undefined, `Session cancelled.${told(notified)}`);
  });
}

export async function restoreSessionAction(classId: string, sessionId: string): Promise<ActionResult> {
  return perform("edit", async (actor) => {
    const { notified } = await restoreSession(actor, { classId, sessionId });
    revalidateClasses();
    return ok(undefined, `Session restored.${told(notified)}`);
  });
}

export async function deleteSessionAction(classId: string, sessionId: string): Promise<ActionResult> {
  const result = await perform("edit", async (actor) => {
    await deleteSession(actor, { classId, sessionId });
    revalidateClasses();
    return ok(undefined);
  });
  if (result.ok) leaveFor(`/admin/classes/${encodeURIComponent(classId)}/sessions`, "session-deleted");
  return result;
}

export async function markAttendanceAction(
  classId: string,
  sessionId: string,
  userId: string,
  status: AttendanceStatus | null,
): Promise<ActionResult<AttendanceChange>> {
  return perform("attendance", async (actor) => {
    const change = await markAttendance(actor, { classId, sessionId, userId, status });
    revalidateClasses();
    return ok(change, status ? `${change.displayName}: ${ATTENDANCE_META[status].label}.` : `${change.displayName}: mark cleared.`);
  });
}

export async function markEveryonePresentAction(classId: string, sessionId: string): Promise<ActionResult> {
  return perform("attendance", async (actor) => {
    const { marked } = await markEveryonePresent(actor, { classId, sessionId });
    revalidateClasses();
    return ok(undefined, marked > 0 ? `${plural(marked, "student")} marked present.` : "Everyone already had a mark.");
  });
}

// ---------------------------------------------------------------------------------------------
// Assignments & grading
// ---------------------------------------------------------------------------------------------

export async function createAssignmentAction(_previous: CreatedState, form: FormData): Promise<CreatedState> {
  return submit("edit", createAssignmentSchema, form, async (actor, data) => {
    const created = await createAssignment(actor, data);
    return { data: { id: created.id }, message: created.published ? `Assignment published.${told(created.notified)}` : "Draft saved. Students can't see it yet." };
  });
}

export async function updateAssignmentAction(_previous: SavedState, form: FormData): Promise<SavedState> {
  return submit("edit", updateAssignmentSchema, form, async (actor, data) => {
    const { notified } = await updateAssignment(actor, data);
    return { data: { saved: true }, message: `Assignment saved.${told(notified)}` };
  });
}

export async function setAssignmentStatusAction(classId: string, assignmentId: string, to: "published" | "closed"): Promise<ActionResult> {
  return perform("edit", async (actor) => {
    const { action, notified } = await setAssignmentStatus(actor, { classId, assignmentId, to });
    revalidateClasses();
    const message = {
      published: `Assignment published.${told(notified)}`,
      closed: "Assignment closed. You can still grade what's turned in.",
      reopened: "Assignment reopened. Students can turn in work again.",
    }[action];
    return ok(undefined, message);
  });
}

export async function deleteAssignmentAction(classId: string, assignmentId: string): Promise<ActionResult> {
  const result = await perform("edit", async (actor) => {
    await deleteAssignment(actor, { classId, assignmentId });
    revalidateClasses();
    return ok(undefined);
  });
  if (result.ok) leaveFor(`/admin/classes/${encodeURIComponent(classId)}/assignments`, "assignment-deleted");
  return result;
}

export type GradeInput = {
  classId: string;
  assignmentId: string;
  userId: string;
  attempt: number;
  returned: boolean;
  gradedAt: string | null;
  shown: { score: number | null; feedback: string };
  score: string;
  feedback: string;
  intent: "save" | "return";
};

/** A failure with `fieldErrors.stale` means the page shows an older version of the work or its grade. */
export async function gradeWorkAction(input: GradeInput): Promise<ActionResult<GradeResult>> {
  return perform("grade", async (actor) => {
    const result = await gradeWork(actor, input).catch((error: unknown) => {
      if (error instanceof StaleWorkError) return fail(error.message, { stale: [error.message] });
      throw error;
    });
    if ("ok" in result) return result;
    revalidateClasses();
    const message = {
      saved: "Saved. Only teachers can see it.",
      returned: `Returned to ${result.displayName}.`,
      updated: `Updated. ${result.displayName} can see the change.`,
    }[result.status];
    return ok(result, message);
  });
}

// ---------------------------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------------------------

export async function createMaterialAction(_previous: CreatedState, form: FormData): Promise<CreatedState> {
  return submit("edit", createMaterialSchema, form, async (actor, data) => {
    const { ids, title } = await createMaterial(actor, data);
    return { data: { id: ids[0] }, message: ids.length === 1 ? `“${title}” added.` : `${plural(ids.length, "material")} added.` };
  });
}

export async function updateMaterialAction(_previous: SavedState, form: FormData): Promise<SavedState> {
  return submit("edit", updateMaterialSchema, form, async (actor, data) => {
    await updateMaterial(actor, data);
    return { data: { saved: true }, message: "Material saved." };
  });
}

export async function moveMaterialAction(classId: string, materialId: string, direction: "up" | "down"): Promise<ActionResult> {
  return perform("edit", async (actor) => {
    await moveMaterial(actor, { classId, materialId, direction });
    revalidateClasses();
    return ok(undefined);
  });
}

/** `leave` is set on the material's own page, which is gone afterwards. */
export async function deleteMaterialAction(classId: string, materialId: string, leave = false): Promise<ActionResult> {
  const result = await perform("edit", async (actor) => {
    const { title } = await deleteMaterial(actor, { classId, materialId });
    revalidateClasses();
    return ok(undefined, `“${title}” deleted.`);
  });
  if (result.ok && leave) leaveFor(`/admin/classes/${encodeURIComponent(classId)}/materials`, "material-deleted");
  return result;
}
