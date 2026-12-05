"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CirclePause, CirclePlay, Ellipsis, History, KeyRound, Pencil, ShieldCheck, Trash2, UserCheck, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  ConfirmConsentDialog,
  ConsentDialog,
  DeleteDialog,
  PauseDialog,
  ProfileDialog,
  ResetPasswordDialog,
  RoleDialog,
  UnpauseDialog,
  type MemberTarget,
} from "./member-dialogs";

type DialogKind = "role" | "consent" | "profile" | "reset" | "pause" | "unpause" | "delete";

/** One-tap "Confirm consent" (with a confirmation step) for a member waiting on parent consent. */
export function ConfirmConsentButton({ member, className, size = "sm" }: { member: MemberTarget; className?: string; size?: "sm" | "xs" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" size={size} variant="secondary" className={className} onClick={() => setOpen(true)}>
        <UserCheck aria-hidden data-icon="inline-start" />
        Confirm consent
      </Button>
      <ConfirmConsentDialog member={member} open={open} onOpenChange={setOpen} />
    </>
  );
}

export type MemberActionsProps = {
  member: MemberTarget;
  /** The signed-in advisor — can't change their own role, pause or delete themselves here. */
  isSelf: boolean;
  className?: string;
};

/** Row actions menu for one member: role, consent, profile, password reset, pause, delete. */
export function MemberActions({ member, isSelf, className }: MemberActionsProps) {
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const openProps = (kind: DialogKind) => ({
    member,
    open: dialog === kind,
    onOpenChange: (open: boolean) => setDialog(open ? kind : null),
  });

  return (
    <div className={cn("flex items-center justify-end", className)}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={triggerRef}
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-10 lg:size-8"
            aria-label={`Actions for ${member.displayName}`}
          >
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="truncate">
            {member.displayName} <span className="font-normal">@{member.username}</span>
          </DropdownMenuLabel>
          <DropdownMenuGroup>
            {!isSelf && (
              <DropdownMenuItem onSelect={() => setDialog("role")}>
                <UserCog aria-hidden />
                Change role…
              </DropdownMenuItem>
            )}
            {!isSelf && (
              <DropdownMenuItem onSelect={() => setDialog("consent")}>
                <ShieldCheck aria-hidden />
                Parent consent…
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setDialog("profile")}>
              <Pencil aria-hidden />
              Edit name &amp; grade…
            </DropdownMenuItem>
            {isSelf ? (
              <DropdownMenuItem asChild>
                <Link href="/change-password">
                  <KeyRound aria-hidden />
                  Change my password
                </Link>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => setDialog("reset")}>
                <KeyRound aria-hidden />
                Reset password…
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild>
              <Link href={`/admin/audit?targetType=user&targetId=${encodeURIComponent(member.id)}`}>
                <History aria-hidden />
                View activity
              </Link>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {!isSelf && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                {member.paused ? (
                  <DropdownMenuItem onSelect={() => setDialog("unpause")}>
                    <CirclePlay aria-hidden />
                    Unpause account…
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={() => setDialog("pause")}>
                    <CirclePause aria-hidden />
                    Pause account…
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem variant="destructive" onSelect={() => setDialog("delete")}>
                  <Trash2 aria-hidden />
                  Delete account…
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <RoleDialog {...openProps("role")} returnFocusRef={triggerRef} />
      <ConsentDialog {...openProps("consent")} returnFocusRef={triggerRef} />
      <ProfileDialog {...openProps("profile")} returnFocusRef={triggerRef} />
      <ResetPasswordDialog {...openProps("reset")} returnFocusRef={triggerRef} />
      <PauseDialog {...openProps("pause")} returnFocusRef={triggerRef} />
      <UnpauseDialog {...openProps("unpause")} returnFocusRef={triggerRef} />
      <DeleteDialog {...openProps("delete")} returnFocusRef={triggerRef} />
    </div>
  );
}
