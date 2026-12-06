import { ShieldCheck } from "lucide-react";
import type { SessionUser } from "@/lib/auth/types";
import { cn } from "@/lib/utils";
import { writeDeniedReason } from "../access";

/** Why this account can't write right now (consent pending, guest, …). Renders nothing for writers. */
export function WritingNotice({ user, className }: { user: SessionUser; className?: string }) {
  const reason = writeDeniedReason(user);
  if (!reason) return null;
  return (
    <div role="note" className={cn("mb-8 flex items-start gap-3 rounded-xl bg-sun-soft p-4 text-sm leading-relaxed text-sun-ink", className)}>
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>{reason}</p>
    </div>
  );
}
