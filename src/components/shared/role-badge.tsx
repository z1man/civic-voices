import type { Role } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

const ROLE_STYLES: Record<Role, { label: string; className: string }> = {
  admin: { label: "Advisor", className: "bg-teal-soft text-teal-ink ring-teal/25" },
  leader: { label: "Student Leader", className: "bg-sun-soft text-sun-ink ring-sun/50" },
  member: { label: "Member", className: "bg-ink-soft text-foreground ring-ink/15" },
  alumni: { label: "Alumni", className: "bg-grape-soft text-grape-ink ring-grape/25" },
  guest: { label: "Guest", className: "bg-muted text-muted-foreground ring-foreground/10" },
};

export type RoleBadgeProps = {
  role: Role;
  /** Override the label (default: Advisor / Student Leader / Member / Alumni / Guest). */
  label?: string;
  className?: string;
};

/**
 * Small pill naming a member's role. Use sparingly — most UI should show only names.
 *
 *   <RoleBadge role={user.role} />
 */
export function RoleBadge({ role, label, className }: RoleBadgeProps) {
  const s = ROLE_STYLES[role];
  return (
    <span
      data-slot="role-badge"
      className={cn(
        "inline-flex h-5 w-fit shrink-0 items-center rounded-full px-2 text-[0.6875rem] font-semibold tracking-wide whitespace-nowrap ring-1 ring-inset",
        s.className,
        className,
      )}
    >
      {label ?? s.label}
    </span>
  );
}
