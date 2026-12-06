import { ShieldCheck } from "lucide-react";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

/** Why this account can read Q&A but not ask, answer or vote (nothing for members who can post). */
export function PostingNotice({ user, className }: { user: SessionUser; className?: string }) {
  if (can(user, "content.post")) return null;
  const message = user.banned
    ? "Your account can't post right now. You can still read questions and answers — please talk to the club advisor."
    : user.consentStatus === "pending"
      ? "You can read every question and answer. Asking, answering and marking answers as helpful open up once the club advisor confirms your parent's permission."
      : "Guest accounts can read questions and answers, but asking, answering and voting are for club members.";
  return (
    <div role="note" className={cn("mb-6 flex items-start gap-3 rounded-xl bg-sun-soft p-4 text-sm leading-relaxed text-sun-ink ring-1 ring-sun/40", className)}>
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>{message}</p>
    </div>
  );
}
