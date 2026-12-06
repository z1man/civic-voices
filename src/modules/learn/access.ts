import "server-only";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";

export function assertLearner(viewer: SessionUser) {
  if (!can(viewer, "learn.use")) throw new UserFacingError("You don't have access to learning right now.");
}

export function assertCourseManager(viewer: SessionUser) {
  if (!can(viewer, "courses.manage")) throw new UserFacingError("Only course managers can make this change.");
}
