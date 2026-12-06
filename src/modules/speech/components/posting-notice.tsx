import { ShieldCheck } from "lucide-react";
import type { SessionUser } from "@/lib/auth/types";
import { can } from "@/lib/auth/permissions";

export function PostingNotice({ user }: { user: SessionUser }) {
  if (can(user, "content.post")) return null;
  return <div className="mb-6 flex items-start gap-3 rounded-xl bg-sun-soft p-4 text-sm leading-relaxed text-sun-ink">
    <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
    <p>{user.consentStatus === "pending"
      ? "The timer and Table Topics are yours to explore. Saving speech text or giving feedback becomes available once the advisor confirms your parent's permission."
      : "The timer and Table Topics are yours to explore. Guest accounts are read-only and cannot save speech text or give feedback."}</p>
  </div>;
}
