import { Activity, Flag, KeyRound, Settings, ShieldCheck, Ticket, Users, type LucideIcon } from "lucide-react";
import { RelativeTime } from "@/components/shared/relative-time";
import { UserAvatar } from "@/components/shared/user-avatar";
import { clubDayKey, formatClub } from "@/lib/time";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { AuditRow } from "../../queries";
import { AUDIT_CATEGORY_TONES, dayKeyDiff, type AuditCategory } from "../../service";

const CATEGORY_ICONS: Record<AuditCategory, LucideIcon> = {
  members: Users,
  invites: Ticket,
  moderation: ShieldCheck,
  reports: Flag,
  settings: Settings,
  accounts: KeyRound,
  other: Activity,
};

function dayLabel(dayKey: string, todayKey: string): string {
  const diff = dayKeyDiff(dayKey, todayKey);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  const [y, m, d] = dayKey.split("-").map(Number);
  const noonUtc = new Date(Date.UTC(y, m - 1, d, 20));
  return formatClub(noonUtc, diff < 7 ? "EEEE" : "EEE, MMM d, yyyy");
}

export function AuditItem({ row, compact = false }: { row: AuditRow; compact?: boolean }) {
  const t = tone(AUDIT_CATEGORY_TONES[row.description.category]);
  const Icon = CATEGORY_ICONS[row.description.category];
  return (
    <li className={cn("flex items-start gap-3.5", compact ? "px-4 py-3" : "px-4 py-3.5 sm:px-5")}>
      <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-lg", t.softBg)}>
        <Icon className={cn("size-4", t.text)} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug font-medium break-words text-foreground">{row.description.summary}</p>
        {row.description.detail && !compact && (
          <p className="mt-0.5 text-sm break-words text-muted-foreground">{row.description.detail}</p>
        )}
        <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
          {row.actor ? (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <UserAvatar avatar={row.actor.avatar} size="xs" />
              <span className="truncate">
                {row.actor.displayName} <span className="text-muted-foreground/80">@{row.actor.username}</span>
              </span>
            </span>
          ) : (
            <span>{row.action.startsWith("seed.") ? "System" : "A deleted account"}</span>
          )}
          <span aria-hidden>·</span>
          <RelativeTime date={row.createdAt} />
        </p>
      </div>
    </li>
  );
}

/** Audit entries grouped by club-local day ("Today", "Yesterday", "Monday", …). */
export function AuditList({ rows, now }: { rows: AuditRow[]; now: Date }) {
  const todayKey = clubDayKey(now);
  const groups = new Map<string, AuditRow[]>();
  for (const row of rows) {
    const key = clubDayKey(row.createdAt);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return (
    <div className="grid gap-6">
      {[...groups.entries()].map(([day, items]) => (
        <section key={day} aria-labelledby={`audit-day-${day}`}>
          <h3 id={`audit-day-${day}`} className="mb-2 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {dayLabel(day, todayKey)}
          </h3>
          <ol className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
            {items.map((row) => (
              <AuditItem key={row.id} row={row} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
