import "server-only";
import { eq } from "drizzle-orm";
import type { Database } from "@/db";
import { user } from "@/db/schema/auth";
import { CLUB } from "@/config/club";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { PUBLIC_COURSE_LOCKED, PUBLIC_DRAFT_LOCKED } from "./constants";
import type { PublicationStatus } from "./types";

/**
 * Who may do what with courses.
 *
 * - Everyone signed in takes courses, guests and members waiting for a parent's permission included.
 * - Leaders and the advisor (`courses.manage`) write courses and publish them for members.
 * - Whatever anyone on the internet can read is the advisor's decision (`announcements.publish_public`), as with public
 *   news and events. That covers the switch that puts a course on the public website, and, while it's there, every
 *   change to its details and to its published lessons, as well as publishing anything into it.
 * - Leaders can always take a public course or lesson down, and work on draft lessons in it.
 */

type Account = Pick<SessionUser, "role" | "banned" | "consentStatus">;
type PublicState = { status: PublicationStatus; publicListed: boolean };

const NO_ACCESS = "You don't have access to learning right now.";

export function assertLearner(viewer: SessionUser) {
  if (!can(viewer, "learn.use")) throw new UserFacingError(NO_ACCESS);
}

export function assertCourseManager(viewer: SessionUser) {
  if (!can(viewer, "courses.manage")) throw new UserFacingError("Only course managers can make this change.");
}

/** The public website is the advisor's: which courses are on it, and what they say there. */
export const canListCourses = (viewer: Account) => can(viewer, "announcements.publish_public");

export function assertCanListCourses(viewer: Account, message = `Only ${CLUB.advisor.name} can change which courses are on the public website.`) {
  if (!canListCourses(viewer)) throw new UserFacingError(message);
}

/** Anyone on the internet can read this course right now (`isPublicCourse` says the same in SQL). */
export const isOnPublicWebsite = (course: PublicState) => course.status === "published" && course.publicListed;

/** Before any change to what visitors read about a public course. Call it with the locked course and the reloaded account. */
export function assertCanChangePublicText(viewer: Account, course: PublicState) {
  if (isOnPublicWebsite(course)) assertCanListCourses(viewer, PUBLIC_COURSE_LOCKED);
}

/** Before publishing a course. With the public switch on, that puts it on the internet. */
export function assertCanPublishCourse(viewer: Account, course: PublicState) {
  if (course.publicListed) assertCanListCourses(viewer, PUBLIC_DRAFT_LOCKED);
}

/**
 * Reload the learner's account and hold it until the transaction ends. One learner's saves then run one after
 * another (including the third-course badge) without blocking foreign-key checks, and a stale session of a
 * paused account can't write.
 */
export async function lockLearner(tx: Database, userId: string) {
  const [account] = await tx.select({ role: user.role, banned: user.banned, consentStatus: user.consentStatus })
    .from(user).where(eq(user.id, userId)).for("no key update");
  if (!can(account, "learn.use")) throw new UserFacingError(NO_ACCESS);
}
