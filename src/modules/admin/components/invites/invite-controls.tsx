"use client";

import { useState } from "react";
import Link from "next/link";
import { Ban, Eye, EyeOff, Printer } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { revokeInviteAction } from "../../actions";
import { maskInviteCode } from "../../service";
import { CopyButton } from "../copy-button";

/** Invite code, masked by default (projector/shoulder-surfing safe) with show + copy controls. */
export function InviteCode({ code }: { code: string }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="inline-flex min-w-0 items-center gap-0.5">
      <code translate="no" className="truncate font-mono text-[0.9375rem] font-semibold tracking-[0.06em] text-foreground">
        {shown ? code : maskInviteCode(code)}
      </code>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-pressed={shown}
        aria-label={shown ? "Hide invite code" : "Show invite code"}
        onClick={() => setShown((value) => !value)}
        className="ml-1 text-muted-foreground"
      >
        {shown ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      </Button>
      <CopyButton value={code} iconOnly srLabel="Copy invite code" variant="ghost" className="text-muted-foreground" toastMessage="Invite code copied." />
    </span>
  );
}

/** Copy link, print card and revoke (with confirmation) for an active invite. */
export function InviteRowActions({ inviteId, url, maskedCode, uses }: { inviteId: string; url: string; maskedCode: string; uses: number }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <CopyButton value={url} label="Copy link" toastMessage="Sign-up link copied." />
      <Button asChild variant="outline" size="sm">
        <Link href={`/admin/invites/${inviteId}/card`}>
          <Printer aria-hidden data-icon="inline-start" />
          Print card
        </Link>
      </Button>
      <ConfirmDialog
        destructive
        title={`Revoke ${maskedCode}?`}
        description={
          uses > 0
            ? "Nobody else will be able to sign up with this code. The accounts already created with it stay active."
            : "Nobody will be able to sign up with this code. Printed cards with it will stop working."
        }
        confirmLabel="Revoke invite"
        onConfirm={() => revokeInviteAction({ inviteId })}
        trigger={
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
            <Ban aria-hidden data-icon="inline-start" />
            Revoke
          </Button>
        }
      />
    </div>
  );
}
