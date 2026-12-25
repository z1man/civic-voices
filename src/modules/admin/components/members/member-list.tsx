import { RelativeTime } from "@/components/shared/relative-time";
import { RoleBadge } from "@/components/shared/role-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdminUserRow } from "@/lib/auth/admin";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { AccountStatus, ConsentBadge, isPausedNow } from "./member-badges";
import { ConfirmConsentButton, MemberActions } from "./member-actions";
import type { MemberTarget } from "./member-dialogs";

function toTarget(row: AdminUserRow, now: Date): MemberTarget {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: row.role,
    grade: row.grade,
    ageBand: row.ageBand,
    consentStatus: row.consentStatus,
    avatar: row.avatar,
    paused: isPausedNow(row, now),
  };
}

function gradeLabel(row: AdminUserRow): string {
  if (row.grade) return `Grade ${row.grade}`;
  if (row.ageBand === "adult") return "Adult";
  return "No grade";
}

function Identity({ row, isSelf }: { row: AdminUserRow; isSelf: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <UserAvatar avatar={row.avatar} size="md" role={row.role} />
      <div className="min-w-0">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-[0.9375rem] leading-snug">
          <span className="truncate font-semibold text-foreground">{row.displayName}</span>
          <span className="truncate text-sm text-muted-foreground">@{row.username}</span>
          {isSelf && <span className="rounded-full bg-muted px-1.5 text-[0.6875rem] font-semibold text-muted-foreground">You</span>}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {gradeLabel(row)}
          {row.ageBand === "under13" && " · under 13"} · Joined {formatClub(row.createdAt, "MMM d, yyyy")}
        </p>
      </div>
    </div>
  );
}

function LastSeen({ date }: { date: Date | null }) {
  // Derived from active sessions, which sign-out, password resets and pauses clear.
  return date ? <RelativeTime date={date} /> : <span className="text-muted-foreground">Not signed in</span>;
}

/** Members as a table on large screens and as cards on phones/tablets. */
export function MemberList({ users, viewerId, now }: { users: AdminUserRow[]; viewerId: string; now: Date }) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8 lg:block">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Member</TableHead>
              <TableHead className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Role</TableHead>
              <TableHead className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Parent consent</TableHead>
              <TableHead className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Account</TableHead>
              <TableHead className="hidden text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase xl:table-cell">Last seen</TableHead>
              <TableHead className="pr-4 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((row) => {
              const target = toTarget(row, now);
              const isSelf = row.id === viewerId;
              return (
                <TableRow key={row.id} className={cn(target.paused && "bg-coral-soft/25")}>
                  <TableCell className="max-w-72 py-3 pl-5">
                    <Identity row={row} isSelf={isSelf} />
                  </TableCell>
                  <TableCell>
                    <RoleBadge role={row.role} />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col items-start gap-1.5">
                      <ConsentBadge status={row.consentStatus} />
                      {row.consentStatus === "pending" && <ConfirmConsentButton member={target} size="xs" />}
                    </div>
                  </TableCell>
                  <TableCell>
                    <AccountStatus state={row} now={now} />
                  </TableCell>
                  <TableCell className="hidden text-sm xl:table-cell">
                    <LastSeen date={row.lastSeenAt} />
                  </TableCell>
                  <TableCell className="pr-4">
                    <MemberActions member={target} isSelf={isSelf} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <ul className="grid grid-cols-1 gap-3 lg:hidden">
        {users.map((row) => {
          const target = toTarget(row, now);
          const isSelf = row.id === viewerId;
          return (
            <li
              key={row.id}
              className={cn("rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8", target.paused && "ring-coral/35")}
            >
              <div className="flex items-start justify-between gap-2">
                <Identity row={row} isSelf={isSelf} />
                <MemberActions member={target} isSelf={isSelf} className="-mt-1 -mr-1" />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <RoleBadge role={row.role} />
                <ConsentBadge status={row.consentStatus} />
                <AccountStatus state={row} now={now} />
              </div>
              <p className="mt-2.5 text-xs text-muted-foreground">
                Last seen: <LastSeen date={row.lastSeenAt} />
              </p>
              {row.consentStatus === "pending" && <ConfirmConsentButton member={target} className="mt-3 h-10 w-full" />}
            </li>
          );
        })}
      </ul>
    </>
  );
}
