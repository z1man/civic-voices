import "server-only";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";

export class LiveAccessError extends UserFacingError {
  constructor(message: string, public readonly status: 403 | 404 = 403) {
    super(message);
    this.name = "LiveAccessError";
  }
}

export function assertLiveLearner(viewer: SessionUser): void {
  if (viewer.mustChangePassword) {
    throw new LiveAccessError("Change your temporary password before joining Live Quiz.");
  }
  if (!can(viewer, "learn.use")) {
    throw new LiveAccessError("Live Quiz requires an active club account.");
  }
}

export function assertLiveHost(viewer: SessionUser, hostId?: string): void {
  assertLiveLearner(viewer);
  if (!can(viewer, "live.host") || (hostId !== undefined && hostId !== viewer.id)) {
    throw new LiveAccessError("Only this room's host can control the quiz.");
  }
}
