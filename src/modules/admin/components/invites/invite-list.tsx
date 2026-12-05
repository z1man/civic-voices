import { Ticket } from "lucide-react";
import { RoleBadge } from "@/components/shared/role-badge";
import type { InviteView } from "@/lib/auth/admin";
import type { InviteStatus } from "@/lib/auth/invites";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { expiryLabel, maskInviteCode, signupUrl, usesLabel } from "../../service";
import { InviteCode, InviteRowActions } from "./invite-controls";

const STATUS: Record<InviteStatus, { label: string; className: string }> = {
  active: { label: "Active", className: "bg-leaf-soft text-leaf-ink ring-leaf/30" },
  used_up: { label: "Used up", className: "bg-muted text-muted-foreground ring-foreground/10" },
  expired: { label: "Expired", className: "bg-muted text-muted-foreground ring-foreground/10" },
  revoked: { label: "Revoked", className: "bg-coral-soft text-coral-ink ring-coral/35" },
};

export function InviteStatusPill({ status, className }: { status: InviteStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center rounded-full px-2 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        s.className,
        className,
      )}
    >
      {s.label}
    </span>
  );
}

function UsageMeter({ uses, maxUses }: { uses: number; maxUses: number }) {
  const pct = Math.min(100, Math.round((uses / Math.max(maxUses, 1)) * 100));
  return (
    <span aria-hidden className="inline-block h-1.5 w-16 overflow-hidden rounded-full bg-muted">
      <span className="block h-full rounded-full bg-sun" style={{ width: `${pct}%` }} />
    </span>
  );
}

function lifecycle(invite: InviteView, now: Date): string {
  switch (invite.status) {
    case "active":
      return expiryLabel(invite.expiresAt, now);
    case "expired":
      return invite.expiresAt ? `Expired ${formatClub(invite.expiresAt, "MMM d, yyyy")}` : "Expired";
    case "revoked":
      return invite.revokedAt ? `Revoked ${formatClub(invite.revokedAt, "MMM d, yyyy")}` : "Revoked";
    case "used_up":
      return "Every use has been taken";
  }
}

/** Invite codes with usage, expiry, note and row actions (copy link, print card, revoke). */
export function InviteList({ invites, origin, now }: { invites: InviteView[]; origin: string; now: Date }) {
  return (
    <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      {invites.map((invite) => {
        const active = invite.status === "active";
        return (
          <li key={invite.id} className="grid gap-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-6">
            <div className="flex min-w-0 items-start gap-3.5">
              <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg", active ? "bg-sun-soft" : "bg-muted")}>
                <Ticket className={cn("size-5", active ? "text-sun-ink" : "text-muted-foreground")} />
              </span>
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {active ? (
                    <InviteCode code={invite.code} />
                  ) : (
                    <code translate="no" className="font-mono text-[0.9375rem] font-semibold tracking-[0.06em] text-muted-foreground">
                      {maskInviteCode(invite.code)}
                    </code>
                  )}
                  <InviteStatusPill status={invite.status} />
                  {invite.role !== "member" && <RoleBadge role={invite.role} />}
                </div>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2 tabular-nums">
                    {invite.maxUses > 1 && <UsageMeter uses={invite.uses} maxUses={invite.maxUses} />}
                    {usesLabel(invite.uses, invite.maxUses)}
                  </span>
                  <span aria-hidden>·</span>
                  <span>{lifecycle(invite, now)}</span>
                </p>
                {invite.note && <p className="text-sm break-words text-foreground/85">“{invite.note}”</p>}
                <p className="text-xs text-muted-foreground">
                  Created {formatClub(invite.createdAt, "MMM d, yyyy")}
                  {invite.createdBy ? ` by ${invite.createdBy.displayName}` : ""}
                </p>
              </div>
            </div>
            {active && (
              <InviteRowActions
                inviteId={invite.id}
                url={signupUrl(origin, invite.code)}
                maskedCode={maskInviteCode(invite.code)}
                uses={invite.uses}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
