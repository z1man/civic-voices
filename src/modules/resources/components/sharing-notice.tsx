import { ShieldCheck } from "lucide-react";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

/** Why this account can browse and save but not share (nothing for members who can post). */
export function SharingNotice({ user, className }: { user: SessionUser; className?: string }) {
  if (can(user, "content.post")) return null;
  const message = user.banned
    ? "Your account can't share right now. You can still use the library. Please talk to the club advisor."
    : user.consentStatus === "pending"
      ? "You can open and save everything here. Sharing resources and marking them helpful opens up once the club advisor confirms your parent's permission."
      : "Guest accounts can open and save everything here. Sharing resources and marking them helpful is for club members.";
  return (
    <div role="note" className={cn("mb-6 flex items-start gap-3 rounded-xl bg-sun-soft p-4 text-sm leading-relaxed text-sun-ink ring-1 ring-sun/40", className)}>
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>{message}</p>
    </div>
  );
}
