"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { ROLE_LABELS, type ConsentStatus, type Role } from "@/lib/auth/types";
import {
  CONSENT_LABELS,
  CONSENT_STATUSES,
  hasMemberFilters,
  memberFilterQuery,
  ROLE_ORDER,
  toQueryString,
  type MemberFilters,
  type MemberSort,
  type MemberStatusFilter,
} from "../../service";

/**
 * Search + filters for the Members table. State lives in the URL (shareable, back-button friendly);
 * typing is debounced. Works as a plain GET form before hydration.
 */
export function MemberFilterBar({ filters }: { filters: MemberFilters }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const id = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const propsKey = toQueryString(memberFilterQuery(filters));
  const [draft, setDraft] = useState(filters);
  const [seenKey, setSeenKey] = useState(propsKey);
  const [requestedKey, setRequestedKey] = useState(propsKey);
  // Adopt filters that changed from outside (back button, quick-view chips) — not our own navigations.
  if (propsKey !== seenKey) {
    setSeenKey(propsKey);
    if (propsKey !== requestedKey) {
      setRequestedKey(propsKey);
      setDraft(filters);
    }
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function go(next: MemberFilters) {
    if (timer.current) clearTimeout(timer.current);
    const key = toQueryString(memberFilterQuery(next));
    setRequestedKey(key);
    startTransition(() => router.replace(`${pathname}${key}`, { scroll: false }));
  }

  function change(patch: Partial<MemberFilters>, debounce = false) {
    const next = { ...draft, ...patch, page: 1 };
    setDraft(next);
    if (timer.current) clearTimeout(timer.current);
    if (debounce) timer.current = setTimeout(() => go(next), 350);
    else go(next);
  }

  const cleared: MemberFilters = { q: "", sort: draft.sort, page: 1 };

  return (
    <form
      role="search"
      action={pathname}
      onSubmit={(event) => {
        event.preventDefault();
        go(draft);
      }}
      className="grid grid-cols-2 gap-2.5 lg:flex lg:flex-wrap lg:items-center"
      aria-busy={pending || undefined}
    >
      <InputGroup className="col-span-2 h-10 bg-card lg:w-72 lg:flex-none xl:w-80">
        <InputGroupAddon>{pending ? <Spinner aria-hidden /> : <Search aria-hidden />}</InputGroupAddon>
        <InputGroupInput
          id={`${id}-q`}
          name="q"
          type="search"
          value={draft.q}
          onChange={(event) => change({ q: event.target.value }, true)}
          placeholder="Search by name or username"
          aria-label="Search members by name or username"
          autoComplete="off"
          spellCheck={false}
          maxLength={60}
        />
        {draft.q && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => change({ q: "" })}>
              <X aria-hidden />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>

      <label className="sr-only" htmlFor={`${id}-role`}>
        Role
      </label>
      <NativeSelect
        id={`${id}-role`}
        name="role"
        value={draft.role ?? ""}
        onChange={(event) => change({ role: (event.target.value || undefined) as Role | undefined })}
        className="w-full bg-card lg:w-auto [&_select]:h-10"
      >
        <NativeSelectOption value="">All roles</NativeSelectOption>
        {ROLE_ORDER.map((role) => (
          <NativeSelectOption key={role} value={role}>
            {ROLE_LABELS[role]}
          </NativeSelectOption>
        ))}
      </NativeSelect>

      <label className="sr-only" htmlFor={`${id}-consent`}>
        Parent consent
      </label>
      <NativeSelect
        id={`${id}-consent`}
        name="consent"
        value={draft.consent ?? ""}
        onChange={(event) => change({ consent: (event.target.value || undefined) as ConsentStatus | undefined })}
        className="w-full bg-card lg:w-auto [&_select]:h-10"
      >
        <NativeSelectOption value="">Any consent</NativeSelectOption>
        {CONSENT_STATUSES.map((status) => (
          <NativeSelectOption key={status} value={status}>
            {CONSENT_LABELS[status]}
          </NativeSelectOption>
        ))}
      </NativeSelect>

      <label className="sr-only" htmlFor={`${id}-status`}>
        Account status
      </label>
      <NativeSelect
        id={`${id}-status`}
        name="status"
        value={draft.status ?? ""}
        onChange={(event) => change({ status: (event.target.value || undefined) as MemberStatusFilter | undefined })}
        className="w-full bg-card lg:w-auto [&_select]:h-10"
      >
        <NativeSelectOption value="">Any status</NativeSelectOption>
        <NativeSelectOption value="active">Active</NativeSelectOption>
        <NativeSelectOption value="paused">Paused</NativeSelectOption>
      </NativeSelect>

      <label className="sr-only" htmlFor={`${id}-sort`}>
        Sort by
      </label>
      <NativeSelect
        id={`${id}-sort`}
        name="sort"
        value={draft.sort}
        onChange={(event) => change({ sort: event.target.value as MemberSort })}
        className="w-full bg-card lg:w-auto [&_select]:h-10"
      >
        <NativeSelectOption value="newest">Newest first</NativeSelectOption>
        <NativeSelectOption value="oldest">Oldest first</NativeSelectOption>
        <NativeSelectOption value="name">Name A–Z</NativeSelectOption>
      </NativeSelect>

      {hasMemberFilters(draft) && (
        <Button type="button" variant="ghost" className="col-span-2 h-10 justify-self-start text-muted-foreground" onClick={() => {
          setDraft(cleared);
          go(cleared);
        }}>
          <X aria-hidden data-icon="inline-start" />
          Clear filters
        </Button>
      )}
    </form>
  );
}
