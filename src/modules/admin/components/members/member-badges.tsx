import { CircleCheck, CirclePause, Hourglass, KeyRound } from "lucide-react";
import type { ConsentStatus } from "@/lib/auth/types";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { CONSENT_LABELS } from "../../service";

const PILL = "inline-flex h-6 w-fit shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold whitespace-nowrap ring-1 ring-inset";

const CONSENT_STYLES: Record<ConsentStatus, { className: string; Icon: typeof Hourglass | null }> = {
  pending: { className: "bg-sun-soft text-sun-ink ring-sun/50", Icon: Hourglass },
  granted: { className: "bg-leaf-soft text-leaf-ink ring-leaf/30", Icon: CircleCheck },
  not_required: { className: "bg-transparent text-muted-foreground ring-foreground/10", Icon: null },
};

/** Parent-consent state (icon + text, never color alone). */
export function ConsentBadge({ status, className }: { status: ConsentStatus; className?: string }) {
  const { className: styles, Icon } = CONSENT_STYLES[status];
  return (
    <span data-slot="consent-badge" className={cn(PILL, styles, className)}>
      {Icon && <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />}
      {CONSENT_LABELS[status]}
    </span>
  );
}

export type AccountState = {
  banned: boolean;
  banExpires: Date | null;
  mustChangePassword: boolean;
};

/** True if the account is paused right now (expired temporary pauses don't count). */
export function isPausedNow(state: Pick<AccountState, "banned" | "banExpires">, now: Date = new Date()): boolean {
  return state.banned && (!state.banExpires || state.banExpires.getTime() > now.getTime());
}

/** Account status: paused (until…), temporary password pending, or active. */
export function AccountStatus({ state, now, className }: { state: AccountState; now: Date; className?: string }) {
  if (isPausedNow(state, now)) {
    return (
      <span className={cn("inline-flex flex-col gap-0.5", className)}>
        <span className={cn(PILL, "bg-coral-soft text-coral-ink ring-coral/35")}>
          <CirclePause aria-hidden className="size-3.5" strokeWidth={2.25} />
          Paused
        </span>
        {state.banExpires && (
          <span className="text-xs text-muted-foreground">until {formatClub(state.banExpires, "MMM d, h:mm a")}</span>
        )}
      </span>
    );
  }
  if (state.mustChangePassword) {
    return (
      <span className={cn(PILL, "bg-sky-soft text-sky-ink ring-sky/40", className)} title="They'll choose a new password at their next sign-in.">
        <KeyRound aria-hidden className="size-3.5" strokeWidth={2.25} />
        Temp password
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground", className)}>
      <span aria-hidden className="size-1.5 rounded-full bg-leaf" />
      Active
    </span>
  );
}
