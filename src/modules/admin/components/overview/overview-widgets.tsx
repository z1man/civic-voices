import Link from "next/link";
import Form from "next/form";
import { Search, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROLE_LABELS, type Role } from "@/lib/auth/types";
import { tone, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type QuickAction = { href: string; title: string; description: string; icon: LucideIcon; tone: Tone };

/** Big, obvious shortcuts for the most common console tasks. */
export function QuickActions({ actions }: { actions: QuickAction[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {actions.map((action) => {
        const t = tone(action.tone);
        const Icon = action.icon;
        return (
          <li key={action.href}>
            <Link
              href={action.href}
              className="group/qa flex h-full items-start gap-3.5 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-[box-shadow,transform] duration-200 outline-none hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg", t.softBg)}>
                <Icon className={cn("size-5", t.text)} />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.9375rem] font-semibold text-foreground group-hover/qa:underline group-hover/qa:decoration-foreground/30 group-hover/qa:underline-offset-4">
                  {action.title}
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{action.description}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Jump straight to a member (password resets, consent, roles). Plain GET form → /admin/users?q=… */
export function MemberSearch() {
  return (
    <Form action="/admin/users" role="search" className="flex gap-2">
      <label htmlFor="overview-member-search" className="sr-only">
        Find a member by name or username
      </label>
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="overview-member-search"
          name="q"
          type="search"
          placeholder="Find a member — name or username"
          autoComplete="off"
          spellCheck={false}
          maxLength={60}
          className="h-10 bg-card pl-9"
        />
      </div>
      <Button type="submit" variant="outline" className="h-10">
        Find
      </Button>
    </Form>
  );
}

const ROLE_TONES: Record<Role, Tone> = { member: "sky", leader: "sun", alumni: "grape", guest: "leaf", admin: "teal" };
const ROLE_ORDER: Role[] = ["member", "leader", "alumni", "guest", "admin"];

/** Members by role as a labeled stacked bar (labels + numbers, never color alone). */
export function RoleBreakdown({ byRole, total }: { byRole: Record<Role, number>; total: number }) {
  return (
    <div>
      <div aria-hidden className="flex h-3 overflow-hidden rounded-full bg-muted">
        {ROLE_ORDER.filter((role) => byRole[role] > 0).map((role) => (
          <span key={role} className={cn("h-full", tone(ROLE_TONES[role]).fill)} style={{ width: `${(byRole[role] / Math.max(total, 1)) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-4 grid gap-2 text-sm">
        {ROLE_ORDER.map((role) => (
          <li key={role} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <span aria-hidden className={cn("size-2.5 rounded-full", tone(ROLE_TONES[role]).fill)} />
              {role === "member" ? "Members" : role === "admin" ? "Advisors" : `${ROLE_LABELS[role].replace("Student ", "")}${role === "alumni" ? "" : "s"}`}
            </span>
            <Link
              href={`/admin/users?role=${role}`}
              className="rounded font-semibold text-foreground tabular-nums underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              aria-label={`${byRole[role]} ${ROLE_LABELS[role]} accounts — show them`}
            >
              {byRole[role]}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
