"use client";

import { useId, useOptimistic, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { ROLE_LABELS, type Role } from "@/lib/auth/types";
import { AUDIT_ACTION_GROUPS, auditActionLabel, toQueryString } from "../../service";

export type AuditFilterState = { action?: string; actorId?: string; targetType?: string; targetId?: string };

/** Action + person filters for the audit log (URL-driven; paging resets on change). */
export function AuditFilterBar({
  filters,
  staff,
}: {
  filters: AuditFilterState;
  staff: { id: string; username: string; displayName: string; role: Role }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(filters);
  const id = useId();
  const knownAction = !filters.action || AUDIT_ACTION_GROUPS.some((g) => g.options.some((o) => o.value === filters.action));
  const knownActor = !filters.actorId || staff.some((s) => s.id === filters.actorId);

  function go(next: AuditFilterState) {
    const qs = toQueryString({ action: next.action, actor: next.actorId, targetType: next.targetType, targetId: next.targetId });
    startTransition(() => {
      setCurrent(next);
      router.replace(`${pathname}${qs}`, { scroll: false });
    });
  }

  return (
    <form
      action={pathname}
      onSubmit={(event) => event.preventDefault()}
      aria-busy={pending || undefined}
      className="grid gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center"
    >
      {filters.targetType && <input type="hidden" name="targetType" value={filters.targetType} />}
      {filters.targetId && <input type="hidden" name="targetId" value={filters.targetId} />}
      <label className="sr-only" htmlFor={`${id}-action`}>
        What happened
      </label>
      <NativeSelect
        id={`${id}-action`}
        name="action"
        value={current.action ?? ""}
        onChange={(event) => go({ ...current, action: event.target.value || undefined })}
        className="w-full bg-card lg:w-72 [&_select]:h-10"
      >
        <NativeSelectOption value="">All activity</NativeSelectOption>
        {!knownAction && filters.action && <NativeSelectOption value={filters.action}>{auditActionLabel(filters.action)}</NativeSelectOption>}
        {AUDIT_ACTION_GROUPS.map((group) => (
          <NativeSelectOptGroup key={group.label} label={group.label}>
            {group.options.map((option) => (
              <NativeSelectOption key={option.value} value={option.value}>
                {option.label}
              </NativeSelectOption>
            ))}
          </NativeSelectOptGroup>
        ))}
      </NativeSelect>

      <label className="sr-only" htmlFor={`${id}-actor`}>
        Who did it
      </label>
      <NativeSelect
        id={`${id}-actor`}
        name="actor"
        value={current.actorId ?? ""}
        onChange={(event) => go({ ...current, actorId: event.target.value || undefined })}
        className="w-full bg-card lg:w-64 [&_select]:h-10"
      >
        <NativeSelectOption value="">Anyone</NativeSelectOption>
        {!knownActor && filters.actorId && <NativeSelectOption value={filters.actorId}>Selected person</NativeSelectOption>}
        {staff.map((person) => (
          <NativeSelectOption key={person.id} value={person.id}>
            {person.displayName} ({person.role === "admin" ? "Advisor" : ROLE_LABELS[person.role]})
          </NativeSelectOption>
        ))}
      </NativeSelect>

      {(current.action || current.actorId) && (
        <Button type="button" variant="ghost" className="h-10 text-muted-foreground sm:justify-self-start" onClick={() => go({ ...current, action: undefined, actorId: undefined })}>
          <X aria-hidden data-icon="inline-start" />
          Clear
        </Button>
      )}
      {pending && <Spinner aria-label="Loading" className="text-muted-foreground" />}
    </form>
  );
}
