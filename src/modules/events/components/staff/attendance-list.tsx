"use client";

import { startTransition, useId, useOptimistic, useState } from "react";
import { Check, Search, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { setAttendanceAction } from "../../actions";
import type { SheetEntry } from "../../staff-queries";

type Filter = "expected" | "missing" | "present" | "everyone";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "expected", label: "Expected" },
  { value: "missing", label: "Not here yet" },
  { value: "present", label: "Checked in" },
  { value: "everyone", label: "Everyone" },
];

const EMPTY: Record<Filter, string> = {
  expected: "Nobody has signed up.",
  missing: "Everyone who signed up is checked in.",
  present: "Nobody is checked in yet.",
  everyone: "No active accounts yet.",
};

function matches(entry: SheetEntry, filter: Filter): boolean {
  const signedUp = entry.status === "registered";
  if (filter === "expected") return signedUp || !!entry.attendance;
  if (filter === "missing") return signedUp && !entry.attendance;
  if (filter === "present") return !!entry.attendance;
  return true;
}

const SIGN_UP = { registered: "Signed up", waitlisted: "On the waitlist", cancelled: "Cancelled" } as const;

function details(entry: SheetEntry): string {
  const signUp = entry.status ? SIGN_UP[entry.status] : "Didn't sign up";
  const helping = entry.helperRoles.length > 0 ? ` · Helping: ${entry.helperRoles.join(", ")}` : "";
  if (!entry.attendance) return `${signUp}${helping}${entry.active ? "" : " · Account paused"}`;
  const time = formatClub(entry.attendance.checkedInAt, "h:mm a");
  const how = entry.attendance.method === "code" ? `Checked in at ${time}` : `Marked present${entry.attendance.markedBy ? ` by ${entry.attendance.markedBy}` : ""} at ${time}`;
  return `${how} · ${signUp}${helping}`;
}

/**
 * Attendance for one event: people who signed up first, and everyone else for walk-ins. Marks show right away and
 * are confirmed by the server. For organizers only, never on the projector.
 */
export function AttendanceList({ eventId, entries, blocked }: { eventId: string; entries: SheetEntry[]; /** Why nobody can be marked right now. */ blocked: string | null }) {
  const searchId = useId();
  const [filter, setFilter] = useState<Filter>(entries.some((entry) => matches(entry, "expected")) ? "expected" : "everyone");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [announcement, setAnnouncement] = useState("");
  const [shown, apply] = useOptimistic(entries, (current: SheetEntry[], mark: { userId: string; present: boolean; at: Date }) =>
    current.map((entry) =>
      entry.userId === mark.userId ? { ...entry, attendance: mark.present ? (entry.attendance ?? { method: "staff" as const, checkedInAt: mark.at, markedBy: "you" }) : null } : entry,
    ),
  );

  const needle = query.trim().toLowerCase().replace(/^@/, "");
  const found = (entry: SheetEntry) => !needle || entry.displayName.toLowerCase().includes(needle) || entry.username.toLowerCase().includes(needle);
  const visible = shown.filter((entry) => matches(entry, filter) && found(entry));
  const elsewhere = needle && filter !== "everyone" && visible.length === 0 ? shown.filter(found).length : 0;

  function mark(entry: SheetEntry, present: boolean) {
    const at = new Date();
    setBusy((current) => new Set(current).add(entry.userId));
    startTransition(async () => {
      apply({ userId: entry.userId, present, at });
      try {
        const result = await setAttendanceAction(eventId, entry.userId, present);
        if (!result.ok) toast.error(result.error);
        setAnnouncement(result.ok ? (result.message ?? "") : result.error);
      } catch (error) {
        if (error && typeof error === "object" && "digest" in error) throw error;
        toast.error("That mark wasn't saved. Please try again.");
      } finally {
        setBusy((current) => new Set([...current].filter((userId) => userId !== entry.userId)));
      }
    });
  }

  return (
    <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
      <div className="grid gap-3 border-b border-border/70 bg-muted/30 p-4 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div role="group" aria-label="Who to show" className="flex flex-wrap gap-1.5">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => setFilter(option.value)}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap ring-1 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  filter === option.value ? "bg-foreground text-background ring-foreground" : "bg-card text-muted-foreground ring-foreground/10 hover:bg-muted hover:text-foreground",
                )}
              >
                {option.label}
                <span className="text-xs tabular-nums opacity-75">{shown.filter((entry) => matches(entry, option.value)).length}</span>
              </button>
            ))}
          </div>
          <div className="relative min-w-0 flex-[1_1_12rem]">
            <label htmlFor={searchId} className="sr-only">
              Find someone
            </label>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find someone"
              autoComplete="off"
              className="h-9 bg-card pl-9"
            />
          </div>
        </div>
        {blocked && <p className="text-sm text-muted-foreground">{blocked}</p>}
      </div>

      {visible.length > 0 ? (
        <ul aria-label="Attendance" className="divide-y divide-border/70">
          {visible.map((entry) => {
            const present = !!entry.attendance;
            return (
              <li key={entry.userId} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5", present && "bg-leaf-soft/35")}>
                <div className="min-w-0 flex-1 basis-56">
                  <UserChip user={entry} showRole />
                  <p className={cn("mt-1 flex items-start gap-1.5 text-xs", present ? "text-leaf-ink" : "text-muted-foreground")}>
                    {present && <Check aria-hidden className="mt-px size-3.5 shrink-0" />}
                    {details(entry)}
                  </p>
                </div>
                {!blocked && (entry.active || present) && (
                  <Button
                    type="button"
                    size="sm"
                    variant={present ? "ghost" : "outline"}
                    onClick={() => mark(entry, !present)}
                    disabled={busy.has(entry.userId)}
                    aria-label={`${present ? "Mark absent" : "Mark present"}: ${entry.displayName}`}
                    className={cn("min-w-32", present && "text-muted-foreground")}
                  >
                    {present ? <UserX aria-hidden data-icon="inline-start" /> : <UserCheck aria-hidden data-icon="inline-start" />}
                    {present ? "Mark absent" : "Mark present"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="grid justify-items-center gap-3 px-5 py-10 text-center text-sm text-muted-foreground">
          <p>{needle ? `Nobody here matches “${query.trim()}”.` : EMPTY[filter]}</p>
          {elsewhere > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={() => setFilter("everyone")}>
              Look in everyone
            </Button>
          )}
        </div>
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
