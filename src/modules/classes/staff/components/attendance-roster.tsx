"use client";

import { startTransition, useOptimistic, useRef, useState } from "react";
import { UsersRound } from "lucide-react";
import { toast } from "sonner";
import { UserChip } from "@/components/shared/user-chip";
import { useServerAction } from "@/hooks/use-server-action";
import type { AvatarConfig, Role } from "@/lib/auth/types";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { ATTENDANCE_META, ATTENDANCE_STATUSES, type AttendanceStatus } from "../../constants";
import { markAttendanceAction, markEveryonePresentAction } from "../actions";
import { BusyButton } from "./form";
import { AttendancePill, Pill } from "./pills";

export type RosterRow = {
  userId: string;
  username: string;
  displayName: string;
  avatar: AvatarConfig;
  role: Role;
  active: boolean;
  enrolled: boolean;
  status: AttendanceStatus | null;
};

type Mark = { userId: string; status: AttendanceStatus | null };

/**
 * Attendance for one session. Marks show right away and are confirmed by the server. Each student is one Tab stop:
 * the arrow keys move between statuses and students, Enter or Space marks, and pressing a status again clears it.
 */
export function AttendanceRoster({ classId, sessionId, rows, canMark }: { classId: string; sessionId: string; rows: RosterRow[]; canMark: boolean }) {
  const [shown, apply] = useOptimistic(rows, (current: RosterRow[], mark: Mark) =>
    current.map((row) => (row.userId === mark.userId ? { ...row, status: mark.status } : row)),
  );
  const [announcement, setAnnouncement] = useState("");
  const everyone = useServerAction();
  const list = useRef<HTMLUListElement>(null);
  const enrolled = shown.filter((row) => row.enrolled);
  const former = shown.filter((row) => !row.enrolled);
  const unmarked = enrolled.filter((row) => row.status === null && row.active).length;
  const count = (status: AttendanceStatus | null) => enrolled.filter((row) => row.status === status).length;

  function mark(row: RosterRow, status: AttendanceStatus) {
    const next = row.status === status ? null : status;
    startTransition(async () => {
      apply({ userId: row.userId, status: next });
      try {
        const result = await markAttendanceAction(classId, sessionId, row.userId, next);
        if (!result.ok) toast.error(result.error);
        setAnnouncement(result.ok ? (result.message ?? "") : result.error);
      } catch (error) {
        if (error && typeof error === "object" && "digest" in error) throw error;
        toast.error("That mark wasn't saved. Please try again.");
      }
    });
  }

  function move(event: React.KeyboardEvent<HTMLUListElement>) {
    const button = (event.target as HTMLElement).closest<HTMLElement>("[data-col]");
    if (!button) return;
    const [row, col] = [Number(button.dataset.row), Number(button.dataset.col)];
    const target = { ArrowRight: [row, col + 1], ArrowLeft: [row, col - 1], ArrowDown: [row + 1, col], ArrowUp: [row - 1, col] }[event.key];
    if (!target) return;
    event.preventDefault();
    list.current?.querySelector<HTMLElement>(`[data-row="${target[0]}"][data-col="${target[1]}"]`)?.focus();
  }

  return (
    <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border/70 bg-muted/30 px-4 py-3.5 sm:px-5">
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {ATTENDANCE_STATUSES.map((status) => (
            <div key={status} className="flex items-baseline gap-1.5">
              <dt className="text-muted-foreground">{ATTENDANCE_META[status].label}</dt>
              <dd className="font-semibold tabular-nums">{count(status)}</dd>
            </div>
          ))}
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted-foreground">Not marked</dt>
            <dd className="font-semibold tabular-nums">{count(null)}</dd>
          </div>
        </dl>
        {canMark && (
          <BusyButton
            type="button"
            size="sm"
            busy={everyone.pending}
            disabled={unmarked === 0}
            onClick={() => everyone.run(() => markEveryonePresentAction(classId, sessionId))}
          >
            <UsersRound aria-hidden data-icon="inline-start" />
            Mark everyone present
          </BusyButton>
        )}
      </div>
      {canMark && unmarked > 0 && (
        <p className="border-b border-border/70 px-4 py-2.5 text-xs leading-relaxed text-muted-foreground sm:px-5">
          Mark who is late or away first: “Mark everyone present” only fills in the {unmarked === 1 ? "student" : `${unmarked} students`} without a mark. Being there
          earns XP, and changing a mark later doesn&apos;t take it back.
        </p>
      )}
      <ul ref={list} aria-label="Students" onKeyDown={move} className="divide-y divide-border/70">
        {enrolled.map((row, index) => (
          <li key={row.userId} className="flex flex-col gap-2.5 px-4 py-3 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-4 sm:px-5">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <UserChip user={row} link={false} />
              {!row.active && <Pill tone="coral">Account paused</Pill>}
            </div>
            {canMark ? (
              <div role="group" aria-label={`Attendance for ${row.displayName}`} className="grid shrink-0 grid-cols-4 gap-1 rounded-lg bg-muted/70 p-1">
                {ATTENDANCE_STATUSES.map((status, column) => {
                  const pressed = row.status === status;
                  const current = row.status ? pressed : column === 0;
                  return (
                    <button
                      key={status}
                      type="button"
                      data-row={index}
                      data-col={column}
                      tabIndex={current ? 0 : -1}
                      aria-pressed={pressed}
                      onClick={() => mark(row, status)}
                      className={cn(
                        "h-9 rounded-md px-2.5 text-[0.8125rem] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 @xl:h-8 @xl:min-w-20",
                        pressed ? tone(ATTENDANCE_META[status].tone).strong : "text-muted-foreground hover:bg-card hover:text-foreground",
                      )}
                    >
                      {ATTENDANCE_META[status].label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <AttendancePill status={row.status} />
            )}
          </li>
        ))}
      </ul>
      {former.length > 0 && (
        <div className="border-t border-border/70 bg-muted/20 px-4 py-3 sm:px-5">
          <p className="text-xs font-medium text-muted-foreground">Not in the class anymore</p>
          <ul className="mt-2 grid gap-2">
            {former.map((row) => (
              <li key={row.userId} className="flex items-center justify-between gap-3">
                <UserChip user={row} link={false} size="xs" />
                <AttendancePill status={row.status} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
