"use client";

import { useId, useState } from "react";
import { Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useServerAction } from "@/hooks/use-server-action";
import { plural } from "@/lib/text";
import { assignHelperAction, deleteRoleAction, removeHelperAction, saveRoleAction } from "../../actions";
import { EVENT_LIMITS as L } from "../../constants";
import type { StaffRole } from "../../staff-queries";
import { BusyButton, TextareaField, TextField } from "./form";

type RoleDraft = { title: string; description: string; slots: number };

/** Common jobs, so the first role is one tap away. */
const STARTERS: RoleDraft[] = [
  { title: "Welcome desk", description: "Greet people at the door and help them check in.", slots: 2 },
  { title: "Set-up crew", description: "Come early to arrange tables and chairs.", slots: 3 },
  { title: "Clean-up crew", description: "Stay a few minutes to put the room back in order.", slots: 3 },
];

/** Add or edit a helper role. */
export function RoleDialog({ eventId, role, starter, trigger }: { eventId: string; role?: StaffRole; starter?: RoleDraft; trigger: React.ReactElement }) {
  const blank = { title: role?.title ?? starter?.title ?? "", description: role?.description ?? starter?.description ?? "", slots: String(role?.slots ?? starter?.slots ?? 1) };
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(blank);
  const { pending, result, run, reset } = useServerAction<{ title: string }>();
  const taken = role?.helpers.length ?? 0;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) {
          setValues(blank);
          reset();
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            run(() => saveRoleAction({ eventId, roleId: role?.id, ...values }), { toastError: false, onSuccess: () => setOpen(false) });
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle className="font-display text-xl leading-tight font-semibold">{role ? "Edit the role" : "Add a helper role"}</DialogTitle>
            <DialogDescription>Members with a spot can pick it on the event page.</DialogDescription>
          </DialogHeader>
          <TextField
            label="Role"
            value={values.title}
            onChange={(event) => setValues({ ...values, title: event.target.value })}
            maxLength={L.roleTitle}
            placeholder="e.g. Timekeeper"
            autoComplete="off"
            error={getFieldError(result, "title")}
          />
          <TextareaField
            label="What they'll do"
            optional
            value={values.description}
            onChange={(event) => setValues({ ...values, description: event.target.value })}
            maxLength={L.roleDescription}
            rows={2}
            error={getFieldError(result, "description")}
          />
          <TextField
            label="How many people"
            type="number"
            inputMode="numeric"
            min={Math.max(1, taken)}
            max={L.roleSlots}
            value={values.slots}
            onChange={(event) => setValues({ ...values, slots: event.target.value })}
            hint={taken > 0 ? `${plural(taken, "person has", "people have")} this role already.` : undefined}
            error={getFieldError(result, "slots")}
            fieldClassName="max-w-40"
          />
          <FormMessage result={result && !result.ok && !result.fieldErrors ? result : null} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={pending}>
                Cancel
              </Button>
            </DialogClose>
            <BusyButton type="submit" busy={pending} busyLabel="Saving…">
              {role ? "Save role" : "Add role"}
            </BusyButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddRole({ eventId, label = "Add a role" }: { eventId: string; label?: string }) {
  return (
    <RoleDialog
      eventId={eventId}
      trigger={
        <Button type="button">
          <Plus aria-hidden data-icon="inline-start" />
          {label}
        </Button>
      }
    />
  );
}

/** For an event without roles: one tap opens the form with a common job filled in. */
export function RoleStarters({ eventId }: { eventId: string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span className="text-sm text-muted-foreground">Or start with</span>
      {STARTERS.map((starter) => (
        <RoleDialog
          key={starter.title}
          eventId={eventId}
          starter={starter}
          trigger={
            <Button type="button" variant="outline" size="sm" className="rounded-full">
              {starter.title}
            </Button>
          }
        />
      ))}
    </div>
  );
}

/**
 * One role with the people who took it. Organizers can put someone with a spot down for it, or take them off;
 * both get a notification.
 */
export function RoleCard({
  eventId,
  role,
  people,
  canEdit,
  canAssign,
}: {
  eventId: string;
  role: StaffRole;
  /** Everyone with a spot. */
  people: { userId: string; displayName: string; username: string }[];
  canEdit: boolean;
  canAssign: boolean;
}) {
  const open = role.slots - role.helpers.length;
  const candidates = people.filter((person) => !role.helpers.some((helper) => helper.userId === person.userId));
  return (
    <li className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <h3 className="font-display text-lg leading-snug font-semibold break-words">{role.title}</h3>
          {role.description && <p className="mt-0.5 text-sm break-words text-muted-foreground">{role.description}</p>}
          <p className="mt-2 text-sm">
            <span className="font-semibold tabular-nums">
              {role.helpers.length} of {role.slots}
            </span>{" "}
            <span className="text-muted-foreground">{open > 0 ? `${role.slots === 1 ? "helper" : "helpers"}, ${open} more needed` : role.slots === 1 ? "helper" : "helpers, that's everyone"}</span>
          </p>
        </div>
        {canEdit && (
          <div className="flex gap-1">
            <RoleDialog
              eventId={eventId}
              role={role}
              trigger={
                <Button type="button" variant="ghost" size="sm" aria-label={`Edit ${role.title}`}>
                  <Pencil aria-hidden data-icon="inline-start" />
                  Edit
                </Button>
              }
            />
            <ConfirmDialog
              destructive
              title={`Remove “${role.title}”?`}
              description={
                role.helpers.length > 0
                  ? `${plural(role.helpers.length, "person has", "people have")} this role. They keep their spot at the event, and get a notification that they're not needed for this anymore.`
                  : "Nobody has taken this role yet."
              }
              confirmLabel="Remove role"
              onConfirm={() => deleteRoleAction(eventId, role.id)}
              trigger={
                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" aria-label={`Remove ${role.title}`}>
                  <Trash2 aria-hidden data-icon="inline-start" />
                  Remove
                </Button>
              }
            />
          </div>
        )}
      </div>

      {role.helpers.length > 0 && (
        <ul aria-label={`Helpers for ${role.title}`} className="mt-4 divide-y divide-border/70 border-t border-border/70">
          {role.helpers.map((helper) => (
            <li key={helper.userId} className="flex items-center justify-between gap-3 py-2.5">
              <UserChip user={helper} />
              {canAssign && <RemoveHelper eventId={eventId} roleId={role.id} userId={helper.userId} name={helper.displayName} role={role.title} />}
            </li>
          ))}
        </ul>
      )}
      {canAssign && open > 0 && candidates.length > 0 && <AssignHelper eventId={eventId} role={role} candidates={candidates} />}
    </li>
  );
}

function AssignHelper({ eventId, role, candidates }: { eventId: string; role: StaffRole; candidates: { userId: string; displayName: string; username: string }[] }) {
  const id = useId();
  const [userId, setUserId] = useState("");
  const { pending, run } = useServerAction();
  // The person may have cancelled or been added since they were picked.
  const picked = candidates.some((person) => person.userId === userId) ? userId : "";
  return (
    <form
      className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (picked) run(() => assignHelperAction(eventId, role.id, picked), { onSuccess: () => setUserId("") });
      }}
    >
      <label htmlFor={id} className="sr-only">
        Add someone to {role.title}
      </label>
      <NativeSelect id={id} value={picked} onChange={(event) => setUserId(event.target.value)} disabled={pending} className="min-w-0 flex-1 basis-48 sm:max-w-xs">
        <NativeSelectOption value="">Choose someone with a spot</NativeSelectOption>
        {candidates.map((person) => (
          <NativeSelectOption key={person.userId} value={person.userId}>
            {person.displayName} (@{person.username})
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <BusyButton type="submit" variant="outline" busy={pending} disabled={!picked}>
        {!pending && <UserPlus aria-hidden data-icon="inline-start" />}
        Add
      </BusyButton>
    </form>
  );
}

function RemoveHelper({ eventId, roleId, userId, name, role }: { eventId: string; roleId: string; userId: string; name: string; role: string }) {
  return (
    <ConfirmDialog
      title={`Take ${name} off “${role}”?`}
      description="They keep their spot at the event and get a notification."
      confirmLabel="Take off"
      onConfirm={() => removeHelperAction(eventId, roleId, userId)}
      trigger={
        <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" aria-label={`Take ${name} off ${role}`}>
          <X aria-hidden />
        </Button>
      }
    />
  );
}
