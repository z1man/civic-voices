"use client";

import { startTransition, useId, useMemo, useOptimistic, useState } from "react";
import { Check, Search, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AvatarConfig, Role } from "@/lib/auth/types";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { setAttendanceAction } from "../actions";
import type { AttendanceMethod, RsvpResponse } from "../constants";
import { RsvpPill } from "./meeting-pills";

export type RosterRow = {
  userId: string;
  username: string;
  displayName: string;
  avatar: AvatarConfig;
  role: Role;
  active: boolean;
  rsvp: RsvpResponse | null;
  attendance: { method: AttendanceMethod; checkedInAt: string; markedBy: string | null } | null;
};

type Filter = "all" | "present" | "absent" | "going";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "present", label: "Present" },
  { value: "absent", label: "Not checked in" },
  { value: "going", label: "RSVP'd going" },
];

function statusLine(row: RosterRow): string {
  if (!row.attendance) return row.active ? "Not checked in" : "Account inactive";
  const time = formatClub(row.attendance.checkedInAt, "h:mm a");
  return row.attendance.method === "code"
    ? `Checked in with the code · ${time}`
    : `Marked present${row.attendance.markedBy ? ` by ${row.attendance.markedBy}` : ""} · ${time}`;
}

/**
 * Staff attendance list: every active member with their RSVP and present/absent state. Filter + search
 * run in the browser; marking is optimistic and confirmed by the server (which re-checks permissions).
 * Private to staff — never shown on the projector.
 */
export function AttendanceRoster({
  meetingId,
  rows,
  canMark,
  blockedReason,
}: {
  meetingId: string;
  rows: RosterRow[];
  canMark: boolean;
  blockedReason: string | null;
}) {
  const searchId = useId();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [announcement, setAnnouncement] = useState("");
  const [optimistic, setOptimistic] = useOptimistic(rows, (current: RosterRow[], change: { userId: string; present: boolean; at: string }) =>
    current.map((row) =>
      row.userId === change.userId
        ? { ...row, attendance: change.present ? (row.attendance ?? { method: "staff", checkedInAt: change.at, markedBy: "you" }) : null }
        : row,
    ),
  );

  const counts = useMemo(
    () => ({
      present: optimistic.filter((row) => row.attendance).length,
      going: optimistic.filter((row) => row.rsvp === "going").length,
      total: optimistic.filter((row) => row.active || row.attendance).length,
    }),
    [optimistic],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase().replace(/^@/, "");
    return optimistic.filter((row) => {
      if (filter === "present" && !row.attendance) return false;
      if (filter === "absent" && (row.attendance || !row.active)) return false;
      if (filter === "going" && row.rsvp !== "going") return false;
      if (!needle) return true;
      return row.displayName.toLowerCase().includes(needle) || row.username.toLowerCase().includes(needle);
    });
  }, [optimistic, filter, query]);

  function mark(row: RosterRow, present: boolean) {
    const at = new Date().toISOString();
    setBusy((current) => new Set(current).add(row.userId));
    startTransition(async () => {
      setOptimistic({ userId: row.userId, present, at });
      try {
        const result = await setAttendanceAction(meetingId, row.userId, present);
        if (!result.ok) {
          toast.error(result.error);
          setAnnouncement(result.error);
        } else {
          setAnnouncement(result.message ?? "");
          if (result.data.changed && result.message) toast.success(result.message);
        }
      } catch (error) {
        if (error && typeof error === "object" && "digest" in error) throw error;
        toast.error("Something went wrong. Please try again.");
      } finally {
        setBusy((current) => {
          const next = new Set(current);
          next.delete(row.userId);
          return next;
        });
      }
    });
  }

  return (
    <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      <div className="grid grid-cols-1 gap-3 border-b border-border/70 bg-muted/30 p-4 sm:p-5">
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted-foreground">Present</dt>
            <dd className="font-display text-xl font-semibold tabular-nums">{counts.present}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted-foreground">RSVP&apos;d going</dt>
            <dd className="font-display text-xl font-semibold tabular-nums">{counts.going}</dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted-foreground">Members</dt>
            <dd className="font-display text-xl font-semibold tabular-nums">{counts.total}</dd>
          </div>
        </dl>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5 py-0.5">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => setFilter(option.value)}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap ring-1 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  filter === option.value
                    ? "bg-foreground text-background ring-foreground"
                    : "bg-card text-muted-foreground ring-foreground/10 hover:bg-muted hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="relative min-w-0 flex-[1_1_12rem]">
            <label htmlFor={searchId} className="sr-only">
              Find a member
            </label>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a member"
              autoComplete="off"
              className="h-9 bg-card pl-9"
            />
          </div>
        </div>
        {!canMark && blockedReason && <p className="text-sm text-muted-foreground">{blockedReason}</p>}
      </div>

      {visible.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">
          {optimistic.length === 0 ? "No active members yet." : "Nobody matches this view."}
        </p>
      ) : (
        <ul className="divide-y divide-border/70" aria-label="Members">
          {visible.map((row) => {
            const present = !!row.attendance;
            const pending = busy.has(row.userId);
            return (
              <li key={row.userId} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5", present && "bg-leaf-soft/35")}>
                <div className="min-w-0 flex-1 basis-56">
                  <UserChip user={row} size="sm" showRole />
                  <p className={cn("mt-1 flex items-center gap-1.5 text-xs", present ? "text-leaf-ink" : "text-muted-foreground")}>
                    {present && <Check aria-hidden className="size-3.5" />}
                    {statusLine(row)}
                  </p>
                </div>
                {row.rsvp ? <RsvpPill response={row.rsvp} mine={false} /> : <span className="text-xs text-muted-foreground">No RSVP</span>}
                {canMark && (row.active || present) && (
                  <Button
                    type="button"
                    size="sm"
                    variant={present ? "ghost" : "outline"}
                    onClick={() => mark(row, !present)}
                    disabled={pending}
                    aria-label={`${present ? "Mark absent" : "Mark present"}: ${row.displayName}`}
                    className="min-w-32"
                  >
                    {present ? <UserX aria-hidden data-icon="inline-start" /> : <UserCheck aria-hidden data-icon="inline-start" />}
                    {present ? "Mark absent" : "Mark present"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
