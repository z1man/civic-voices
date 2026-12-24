"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Check, HandHeart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { noAnswerMessage } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { setHelpingAction } from "../actions";
import type { MemberRole } from "../queries";

/** "2 more needed" · "1 more needed" · "All set" */
function needed(role: MemberRole): string {
  const open = role.slots - role.taken;
  return open <= 0 ? "All set" : `${open} more needed`;
}

/**
 * Jobs people can take on. Shows how many helpers are still needed (never who they are) and lets someone with a
 * spot take a role or give it back. While that isn't possible, `blocked` says why and the buttons stay away.
 */
export function HelperRoles({ eventId, roles, blocked }: { eventId: string; roles: MemberRole[]; /** Why nobody can change roles right now, or null. */ blocked: string | null }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(roles, (current: MemberRole[], change: { id: string; helping: boolean }) =>
    current.map((role) => (role.id === change.id ? { ...role, mine: change.helping, taken: Math.max(0, role.taken + (change.helping ? 1 : -1)) } : role)),
  );

  function change(role: MemberRole, helping: boolean) {
    if (busy) return;
    setBusy(role.id);
    startTransition(async () => {
      setShown({ id: role.id, helping });
      try {
        const result = await setHelpingAction(eventId, role.id, helping);
        const text = result.ok ? (result.message ?? "") : result.error;
        if (result.ok) toast.success(text);
        else toast.error(text);
        setMessage(text);
      } catch (error) {
        toast.error(noAnswerMessage(error));
      } finally {
        setBusy(null);
      }
    });
  }

  return (
    <div>
      {blocked && <p className="mb-3 text-sm text-muted-foreground">{blocked}</p>}
      <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
        {shown.map((role) => {
          const full = role.taken >= role.slots;
          return (
            <li key={role.id} id={`role-${role.id}`} className={cn("flex scroll-mt-24 flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5", role.mine && "bg-grape-soft/45")}>
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-semibold">{role.title}</p>
                {role.description && <p className="mt-0.5 text-sm text-muted-foreground">{role.description}</p>}
                <p className={cn("mt-1 text-xs font-medium", role.mine ? "text-grape-ink" : "text-muted-foreground")}>
                  {role.mine ? "You're helping with this" : needed(role)}
                </p>
              </div>
              {blocked ? null : role.mine ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10"
                  disabled={busy !== null}
                  aria-busy={busy === role.id || undefined}
                  aria-label={`Give back: ${role.title}`}
                  onClick={() => change(role, false)}
                >
                  {busy === role.id ? <Spinner aria-hidden data-icon="inline-start" /> : <Check aria-hidden data-icon="inline-start" />}
                  Give it back
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  className="h-10"
                  disabled={full || busy !== null}
                  aria-busy={busy === role.id || undefined}
                  aria-label={full ? `All set: ${role.title}` : `I'll help: ${role.title}`}
                  onClick={() => change(role, true)}
                >
                  {busy === role.id ? <Spinner aria-hidden data-icon="inline-start" /> : <HandHeart aria-hidden data-icon="inline-start" />}
                  {full ? "All set" : "I'll help"}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
    </div>
  );
}
