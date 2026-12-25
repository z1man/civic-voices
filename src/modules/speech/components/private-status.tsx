import { StatusBadge } from "@/components/shared/status-badge";
import type { ContentStatus } from "@/lib/moderation/types";

/** Approved speeches and reviews stay private, so "Published" would say the wrong thing. */
export function PrivateStatus({ status }: { status: ContentStatus }) {
  return <StatusBadge status={status} label={status === "published" ? "Approved" : undefined} />;
}
