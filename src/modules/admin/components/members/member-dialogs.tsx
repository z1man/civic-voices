"use client";

import { useId, useState } from "react";
import { KeyRound, LogOut, ShieldCheck, TriangleAlert } from "lucide-react";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ROLE_LABELS, type AgeBand, type AvatarConfig, type ConsentStatus, type Role } from "@/lib/auth/types";
import { DISPLAY_NAME_MAX, GRADES } from "@/lib/auth/validation";
import { cn } from "@/lib/utils";
import {
  changeRoleAction,
  deleteAccountAction,
  pauseAccountAction,
  resetPasswordAction,
  setConsentAction,
  unpauseAccountAction,
  updateProfileAction,
} from "../../actions";
import { CONSENT_LABELS, ROLE_DESCRIPTIONS, ROLE_ORDER } from "../../service";
import { CopyButton } from "../copy-button";
import { useActionRunner } from "../use-action-runner";

export type MemberTarget = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  grade: number | null;
  ageBand: AgeBand;
  consentStatus: ConsentStatus;
  avatar: AvatarConfig;
  paused: boolean;
};

type DialogProps = {
  member: MemberTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where focus goes when the dialog closes (e.g. the row's menu button, since menu items unmount). */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
};

function MemberDialog({
  open,
  onOpenChange,
  returnFocusRef,
  children,
  ...contentProps
}: Omit<DialogProps, "member"> & React.ComponentProps<typeof DialogContent>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        {...contentProps}
        onCloseAutoFocus={(event) => {
          const target = returnFocusRef?.current;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

const OPTION_CARD = cn(
  "flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card px-3.5 py-3 font-normal transition-colors",
  "hover:bg-muted/60 has-data-checked:border-primary/40 has-data-checked:bg-primary/6",
);

function Who({ member, title, description }: { member: MemberTarget; title: React.ReactNode; description?: React.ReactNode }) {
  return (
    <DialogHeader className="gap-3 pr-8">
      <div className="flex items-center gap-3">
        <UserAvatar avatar={member.avatar} size="md" />
        <div className="min-w-0">
          <DialogTitle className="font-display text-xl leading-tight font-semibold">{title}</DialogTitle>
          <p className="mt-1 truncate text-sm text-muted-foreground">
            {member.displayName} · @{member.username}
          </p>
        </div>
      </div>
      {description && <DialogDescription>{description}</DialogDescription>}
    </DialogHeader>
  );
}

function Footer({ pending, submitLabel, destructive, disabled }: { pending: boolean; submitLabel: string; destructive?: boolean; disabled?: boolean }) {
  return (
    <DialogFooter>
      <DialogClose asChild>
        <Button type="button" variant="outline" disabled={pending}>
          Cancel
        </Button>
      </DialogClose>
      <Button
        type="submit"
        variant={destructive ? "destructive" : "default"}
        disabled={pending || disabled}
        aria-busy={pending || undefined}
        className={destructive ? "bg-destructive text-white hover:bg-destructive/90 dark:text-background" : undefined}
      >
        {pending && <Spinner data-icon="inline-start" aria-hidden />}
        {submitLabel}
      </Button>
    </DialogFooter>
  );
}

function Callout({ tone = "warning", children }: { tone?: "warning" | "info"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-lg px-3.5 py-3 text-sm",
        tone === "warning" ? "bg-sun-soft text-foreground ring-1 ring-sun/50" : "bg-muted/70 text-foreground ring-1 ring-foreground/8",
      )}
    >
      {tone === "warning" ? (
        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
      ) : (
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-teal-ink" />
      )}
      <div>{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Role
// ---------------------------------------------------------------------------------------------

function RoleForm({ member, onDone }: { member: MemberTarget; onDone: () => void }) {
  const [role, setRole] = useState<Role>(member.role);
  const { pending, result, run } = useActionRunner<undefined>();
  const id = useId();
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => changeRoleAction({ userId: member.id, role }), { onSuccess: onDone });
      }}
    >
      <Who member={member} title={`Change ${member.displayName}'s role`} description="Roles decide what someone can do in Civic Voices." />
      <RadioGroup value={role} onValueChange={(value) => setRole(value as Role)} aria-label="Role" className="gap-2">
        {ROLE_ORDER.map((option) => (
          <Label key={option} htmlFor={`${id}-${option}`} className={OPTION_CARD}>
            <RadioGroupItem id={`${id}-${option}`} value={option} className="mt-0.5" />
            <span className="grid gap-0.5">
              <span className="flex items-center gap-2 text-sm font-semibold">
                {ROLE_LABELS[option]}
                {option === member.role && <span className="rounded-full bg-muted px-1.5 text-[0.6875rem] font-semibold text-muted-foreground">Current</span>}
              </span>
              <span className="text-sm text-muted-foreground">{ROLE_DESCRIPTIONS[option]}</span>
            </span>
          </Label>
        ))}
      </RadioGroup>
      {role === "admin" && member.role !== "admin" && (
        <Callout>
          <strong className="font-semibold">Advisor access is powerful.</strong> {member.displayName} will be able to manage every
          member, invite, and setting. Students should be Student Leaders instead.
        </Callout>
      )}
      <FormMessage result={result} />
      <Footer pending={pending} submitLabel="Save role" disabled={role === member.role} />
    </form>
  );
}

export function RoleDialog({ member, open, onOpenChange, returnFocusRef }: DialogProps) {
  return (
    <MemberDialog open={open} onOpenChange={onOpenChange} returnFocusRef={returnFocusRef} className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
      <RoleForm member={member} onDone={() => onOpenChange(false)} />
    </MemberDialog>
  );
}

// ---------------------------------------------------------------------------------------------
// Parent consent
// ---------------------------------------------------------------------------------------------

const CONSENT_OPTIONS: { value: ConsentStatus; description: string }[] = [
  { value: "granted", description: "Their parent or guardian said yes. They can post (posts are still moderated)." },
  { value: "pending", description: "They can read and learn, but can't post yet." },
  { value: "not_required", description: "Only for members who are 13 or older." },
];

function ConsentForm({ member, onDone }: { member: MemberTarget; onDone: () => void }) {
  const [status, setStatus] = useState<ConsentStatus>(member.consentStatus === "pending" ? "granted" : member.consentStatus);
  const { pending, result, run } = useActionRunner<undefined>();
  const id = useId();
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => setConsentAction({ userId: member.id, status }), { onSuccess: onDone });
      }}
    >
      <Who
        member={member}
        title="Parent consent"
        description={`Members under 13 need a parent or guardian's permission before they can post. Current status: ${CONSENT_LABELS[member.consentStatus]}.`}
      />
      <RadioGroup value={status} onValueChange={(value) => setStatus(value as ConsentStatus)} aria-label="Consent status" className="gap-2">
        {CONSENT_OPTIONS.map((option) => (
          <Label key={option.value} htmlFor={`${id}-${option.value}`} className={OPTION_CARD}>
            <RadioGroupItem id={`${id}-${option.value}`} value={option.value} className="mt-0.5" />
            <span className="grid gap-0.5">
              <span className="text-sm font-semibold">{CONSENT_LABELS[option.value]}</span>
              <span className="text-sm text-muted-foreground">{option.description}</span>
            </span>
          </Label>
        ))}
      </RadioGroup>
      {status === "granted" && member.consentStatus !== "granted" && (
        <Callout tone="info">Only confirm after you have the parent&apos;s or guardian&apos;s permission in writing (an email or a signed note).</Callout>
      )}
      <FormMessage result={result} />
      <Footer pending={pending} submitLabel="Save" disabled={status === member.consentStatus} />
    </form>
  );
}

export function ConsentDialog({ member, open, onOpenChange, returnFocusRef }: DialogProps) {
  return (
    <MemberDialog open={open} onOpenChange={onOpenChange} returnFocusRef={returnFocusRef} className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg">
      <ConsentForm member={member} onDone={() => onOpenChange(false)} />
    </MemberDialog>
  );
}

function ConfirmConsentForm({ member, onDone }: { member: MemberTarget; onDone: () => void }) {
  const { pending, result, run } = useActionRunner<undefined>();
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => setConsentAction({ userId: member.id, status: "granted" }), { onSuccess: onDone });
      }}
    >
      <Who
        member={member}
        title="Confirm parent consent?"
        description={`Only confirm after you have the permission of ${member.displayName}'s parent or guardian in writing (an email or a signed note). They'll be able to post right away (still moderated), and we'll let them know.`}
      />
      <FormMessage result={result} />
      <Footer pending={pending} submitLabel="Yes, consent received" />
    </form>
  );
}

export function ConfirmConsentDialog({ member, open, onOpenChange, returnFocusRef }: DialogProps) {
  return (
    <MemberDialog open={open} onOpenChange={onOpenChange} returnFocusRef={returnFocusRef} className="sm:max-w-md">
      <ConfirmConsentForm member={member} onDone={() => onOpenChange(false)} />
    </MemberDialog>
  );
}

// ---------------------------------------------------------------------------------------------
// Password reset (shows the temporary password once)
// ---------------------------------------------------------------------------------------------

export function ResetPasswordDialog({ member, open, onOpenChange, returnFocusRef }: DialogProps) {
  const { pending, result, run, reset } = useActionRunner<{ tempPassword: string; displayName: string; username: string }>();
  const issued = result?.ok ? result.data : null;

  function handleOpenChange(next: boolean) {
    if (pending) return;
    onOpenChange(next);
    // Forget the temporary password as soon as the dialog closes.
    if (!next) reset();
  }

  return (
    <MemberDialog
      open={open}
      onOpenChange={handleOpenChange}
      returnFocusRef={returnFocusRef}
      className="sm:max-w-md"
      onInteractOutside={(event) => {
        if (issued || pending) event.preventDefault();
      }}
    >
      {issued ? (
        <div className="grid gap-5">
          <DialogHeader className="items-center gap-3 text-center">
            <span aria-hidden className="grid size-12 place-items-center rounded-full bg-leaf-soft">
              <KeyRound className="size-5 text-leaf-ink" />
            </span>
            <DialogTitle className="font-display text-xl font-semibold">Temporary password for {issued.displayName}</DialogTitle>
            <DialogDescription>Give it to them in person. They&apos;ll choose their own password right after signing in.</DialogDescription>
          </DialogHeader>
          <div role="status" aria-live="polite" className="grid gap-3 rounded-xl bg-muted/60 p-4 text-center ring-1 ring-foreground/8">
            <div>
              <p className="text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Username</p>
              <p className="font-mono text-base font-medium">{issued.username}</p>
            </div>
            <div>
              <p className="text-[0.6875rem] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Temporary password</p>
              <p translate="no" className="font-mono text-2xl font-semibold tracking-wide break-all select-all">
                {issued.tempPassword}
              </p>
            </div>
          </div>
          <div className="flex justify-center">
            <CopyButton value={issued.tempPassword} label="Copy password" toastMessage="Password copied — keep it somewhere private." />
          </div>
          <Callout>
            For privacy, this password is shown <strong className="font-semibold">only once</strong>. If it gets lost, simply reset it again.
          </Callout>
          <DialogFooter>
            <Button type="button" onClick={() => handleOpenChange(false)}>
              Done
            </Button>
          </DialogFooter>
        </div>
      ) : (
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            run(() => resetPasswordAction({ userId: member.id }), { toastSuccess: false });
          }}
        >
          <Who member={member} title="Reset password?" />
          <ul className="grid gap-2.5 text-sm">
            <li className="flex items-start gap-2.5">
              <LogOut aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              They&apos;ll be signed out on every device.
            </li>
            <li className="flex items-start gap-2.5">
              <KeyRound aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              You&apos;ll get a temporary password to give them — shown once.
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              They&apos;ll choose a new password at their next sign-in.
            </li>
          </ul>
          <FormMessage result={result} />
          <Footer pending={pending} submitLabel="Reset password" />
        </form>
      )}
    </MemberDialog>
  );
}

// ---------------------------------------------------------------------------------------------
// Pause / unpause
// ---------------------------------------------------------------------------------------------

const PAUSE_OPTIONS = [
  { value: "0", label: "Until I unpause it" },
  { value: "1", label: "1 day" },
  { value: "3", label: "3 days" },
  { value: "7", label: "1 week" },
  { value: "14", label: "2 weeks" },
  { value: "30", label: "30 days" },
];

function PauseForm({ member, onDone }: { member: MemberTarget; onDone: () => void }) {
  const [days, setDays] = useState("0");
  const [reason, setReason] = useState("");
  const { pending, result, run } = useActionRunner<undefined>();
  const id = useId();
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => pauseAccountAction({ userId: member.id, days: Number(days), reason: reason.trim() || undefined }), { onSuccess: onDone });
      }}
    >
      <Who
        member={member}
        title="Pause this account?"
        description="They'll be signed out right away and can't sign in until the pause ends. Their posts and progress stay. Their spots at events during the pause go to the next person in line."
      />
      <Field>
        <FieldLabel htmlFor={`${id}-days`}>How long?</FieldLabel>
        <NativeSelect id={`${id}-days`} value={days} onChange={(event) => setDays(event.target.value)} className="w-full">
          {PAUSE_OPTIONS.map((option) => (
            <NativeSelectOption key={option.value} value={option.value}>
              {option.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field data-invalid={getFieldError(result, "reason") ? true : undefined}>
        <FieldLabel htmlFor={`${id}-reason`}>
          Reason <span className="font-normal text-muted-foreground">(optional)</span>
        </FieldLabel>
        <Textarea
          id={`${id}-reason`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={300}
          rows={3}
          placeholder="A short private note for the audit log"
          aria-describedby={`${id}-reason-help`}
        />
        <FieldDescription id={`${id}-reason-help`}>Only advisors see this. Please don&apos;t include personal information.</FieldDescription>
      </Field>
      <FormMessage result={result} />
      <Footer pending={pending} submitLabel="Pause account" destructive />
    </form>
  );
}

export function PauseDialog({ member, open, onOpenChange, returnFocusRef }: DialogProps) {
  return (
    <MemberDialog open={open} onOpenChange={onOpenChange} returnFocusRef={returnFocusRef} className="sm:max-w-md">
      <PauseForm member={member} onDone={() => onOpenChange(false)} />
    </MemberDialog>
  );
}

function UnpauseForm({ member, onDone }: { member: MemberTarget; onDone: () => void }) {
  const { pending, result, run } = useActionRunner<undefined>();
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => unpauseAccountAction({ userId: member.id }), { onSuccess: onDone });
      }}
    >
      <Who member={member} title="Unpause this account?" description={`${member.displayName} will be able to sign in again right away.`} />
      <FormMessage result={result} />
      <Footer pending={pending} submitLabel="Unpause" />
    </form>
  );
}

export function UnpauseDialog({ member, open, onOpenChange, returnFocusRef }: DialogProps) {
  return (
    <MemberDialog open={open} onOpenChange={onOpenChange} returnFocusRef={returnFocusRef} className="sm:max-w-md">
      <UnpauseForm member={member} onDone={() => onOpenChange(false)} />
    </MemberDialog>
  );
}

// ---------------------------------------------------------------------------------------------
// Delete (type the username to confirm)
// ---------------------------------------------------------------------------------------------

function DeleteForm({ member, onDone }: { member: MemberTarget; onDone: () => void }) {
  const [typed, setTyped] = useState("");
  const { pending, result, run } = useActionRunner<undefined>();
  const id = useId();
  const matches = typed.trim().replace(/^@/, "").toLowerCase() === member.username;
  const error = getFieldError(result, "confirm");
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!matches) return;
        run(() => deleteAccountAction({ userId: member.id, confirm: typed }), { onSuccess: onDone });
      }}
    >
      <Who member={member} title="Delete this account forever?" />
      <div className="grid gap-2 rounded-lg bg-destructive/8 px-3.5 py-3 text-sm ring-1 ring-destructive/20">
        <p className="font-semibold text-destructive">This can&apos;t be undone.</p>
        <p className="text-foreground">
          Their profile, posts, class work, progress, certificates, and volunteer hours are deleted. Discussions and questions they
          started go together with everyone&apos;s replies and answers.
        </p>
        <p className="text-foreground">
          Classes, courses, quizzes, events, and announcements they made stay.
          {member.role === "leader" || member.role === "admin" ? " Do they teach a class? Add another teacher to it first." : ""}
        </p>
        <p className="text-foreground">
          Reports they filed are kept without their name, and the audit log keeps a record that you deleted the account.
        </p>
        <p className="text-muted-foreground">Just need a break? Pause the account instead.</p>
      </div>
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={`${id}-confirm`}>
          Type <span className="font-mono font-semibold">{member.username}</span> to confirm
        </FieldLabel>
        <Input
          id={`${id}-confirm`}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-confirm-error` : undefined}
          className="font-mono"
        />
        <FieldError id={`${id}-confirm-error`}>{error}</FieldError>
      </Field>
      <FormMessage result={result && !error ? result : null} />
      <Footer pending={pending} submitLabel="Delete account" destructive disabled={!matches} />
    </form>
  );
}

export function DeleteDialog({ member, open, onOpenChange, returnFocusRef }: DialogProps) {
  return (
    <MemberDialog open={open} onOpenChange={onOpenChange} returnFocusRef={returnFocusRef} className="sm:max-w-md">
      <DeleteForm member={member} onDone={() => onOpenChange(false)} />
    </MemberDialog>
  );
}

// ---------------------------------------------------------------------------------------------
// Profile (display name + grade)
// ---------------------------------------------------------------------------------------------

function ProfileForm({ member, onDone }: { member: MemberTarget; onDone: () => void }) {
  const [displayName, setDisplayName] = useState(member.displayName);
  const [grade, setGrade] = useState(member.grade === null ? "" : String(member.grade));
  const { pending, result, run } = useActionRunner<undefined>();
  const id = useId();
  const nameError = getFieldError(result, "displayName");
  const gradeError = getFieldError(result, "grade");
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => updateProfileAction({ userId: member.id, displayName, grade }), { onSuccess: onDone });
      }}
    >
      <Who member={member} title="Edit name & grade" description="Fix a display name that isn't “first name + last initial”, or update a grade." />
      <Field data-invalid={nameError ? true : undefined}>
        <FieldLabel htmlFor={`${id}-name`}>Display name</FieldLabel>
        <Input
          id={`${id}-name`}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={DISPLAY_NAME_MAX}
          autoComplete="off"
          aria-invalid={nameError ? true : undefined}
          aria-describedby={`${id}-name-help${nameError ? ` ${id}-name-error` : ""}`}
        />
        <FieldDescription id={`${id}-name-help`}>First name + last initial, like “Maya R.”</FieldDescription>
        <FieldError id={`${id}-name-error`}>{nameError}</FieldError>
      </Field>
      <Field data-invalid={gradeError ? true : undefined}>
        <FieldLabel htmlFor={`${id}-grade`}>Grade</FieldLabel>
        <NativeSelect id={`${id}-grade`} value={grade} onChange={(event) => setGrade(event.target.value)} className="w-full">
          <NativeSelectOption value="">Adult / alumni (no grade)</NativeSelectOption>
          {GRADES.map((g) => (
            <NativeSelectOption key={g} value={String(g)}>
              Grade {g}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError>{gradeError}</FieldError>
      </Field>
      <FormMessage result={result && !nameError && !gradeError ? result : null} />
      <Footer pending={pending} submitLabel="Save changes" />
    </form>
  );
}

export function ProfileDialog({ member, open, onOpenChange, returnFocusRef }: DialogProps) {
  return (
    <MemberDialog open={open} onOpenChange={onOpenChange} returnFocusRef={returnFocusRef} className="sm:max-w-md">
      <ProfileForm member={member} onDone={() => onOpenChange(false)} />
    </MemberDialog>
  );
}
