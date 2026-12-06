import { ShieldCheck } from "lucide-react";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";

/** Explains why guests and members awaiting parent consent can read but not post or react. */
export function ForumPostingNotice({ user }: { user: SessionUser }) {
  if (can(user, "content.post")) return null;
  return (
    <div role="note" className="mb-8 flex items-start gap-3 rounded-xl bg-sun-soft p-4 text-sm leading-relaxed text-sun-ink">
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>
        {user.consentStatus === "pending"
          ? "You can read every discussion now. Posting, replying and reactions open once the club advisor confirms your parent's permission."
          : "Your account can read every discussion, but it can't post, reply or react."}
      </p>
    </div>
  );
}
