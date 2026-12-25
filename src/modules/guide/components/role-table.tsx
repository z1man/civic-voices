import { Check, Minus } from "lucide-react";
import { can } from "@/lib/auth/permissions";
import type { Permission, Role } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

const ROLES: { role: Role; label: string }[] = [
  { role: "guest", label: "Guests" },
  { role: "member", label: "Students" },
  { role: "leader", label: "Student leaders" },
  { role: "admin", label: "Advisor" },
];

/** What people do on the site, and the permission the site itself checks for it. */
const ABILITIES: { label: string; needs: Permission }[] = [
  { label: "Read courses, announcements, events, and discussions", needs: "learn.use" },
  { label: "Take quizzes, play live quizzes, and practice speeches", needs: "learn.use" },
  { label: "Say if you're coming, sign up for events, check in, and log volunteer hours", needs: "rewards.earn" },
  { label: "Post, ask, answer, and share (students' new posts are checked first)", needs: "content.post" },
  { label: "Write for the public blog", needs: "blog.write" },
  { label: "Teach a class and grade its work", needs: "classes.manage" },
  { label: "Post announcements, and plan meetings and events", needs: "announcements.publish" },
  { label: "Approve posts and handle reports", needs: "content.moderate" },
  { label: "Publish posts on the public blog", needs: "blog.publish" },
  { label: "Host live quizzes and edit courses", needs: "live.host" },
  { label: "Put news, events, and courses on the public website", needs: "announcements.publish_public" },
  { label: "Invite people, confirm permission, and reset passwords", needs: "users.manage" },
  { label: "See how the club is doing, read feedback, and look up who changed what", needs: "audit.view" },
];

const allows = (role: Role, permission: Permission) => can({ role, banned: false, consentStatus: "not_required" }, permission);

const FRAME = "rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8";

/** Who can do what, straight from the site's own rules. */
export function RoleTable() {
  return (
    <>
      <RoleList />
      <RoleGrid />
    </>
  );
}

/** On phones, where a table with four columns doesn't fit. */
function RoleList() {
  return (
    <ul className={cn(FRAME, "divide-y divide-border/70 text-sm sm:hidden")}>
      {ABILITIES.map(({ label, needs }) => {
        const allowed = ROLES.filter(({ role }) => allows(role, needs));
        const names = allowed.length === ROLES.length ? ["Everyone with an account"] : allowed.map((item) => item.label);
        return (
          <li key={label} className="space-y-2 px-4 py-3">
            <p>{label}</p>
            <ul className="flex flex-wrap gap-1.5">
              {names.map((name) => (
                <li key={name} className="rounded-full bg-leaf-soft px-2 py-0.5 text-xs font-medium text-leaf-ink">
                  {name}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

function RoleGrid() {
  return (
    <div className={cn(FRAME, "overflow-hidden max-sm:hidden")}>
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className="px-5 py-3.5 font-semibold">
              What you can do
            </th>
            {ROLES.map(({ role, label }) => (
              <th key={role} scope="col" className="w-28 px-3 py-3.5 text-center font-semibold">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {ABILITIES.map(({ label, needs }) => (
            <tr key={label}>
              <th scope="row" className="px-5 py-3 font-normal">
                {label}
              </th>
              {ROLES.map(({ role }) => (
                <td key={role} className="px-3 py-3 text-center">
                  {allows(role, needs) ? (
                    <Check role="img" aria-label="Yes" className="mx-auto size-5 text-leaf-ink" />
                  ) : (
                    <Minus role="img" aria-label="No" className="mx-auto size-4 text-muted-foreground/60" />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
