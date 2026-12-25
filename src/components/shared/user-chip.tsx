import Link from "next/link";
import { UserAvatar, type AvatarSize } from "@/components/shared/user-avatar";
import { ROLE_LABELS, type AvatarConfig, type Role } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

export type UserChipUser = {
  username: string;
  displayName: string;
  avatar?: AvatarConfig | null;
  role?: Role;
};

export type UserChipProps = {
  user: UserChipUser;
  /** `sm` (default) for bylines and lists, `md` for cards, `xs` for dense tables. */
  size?: "xs" | "sm" | "md";
  /** Show "@username" after the display name. Default true. */
  showUsername?: boolean;
  /** Show a small role pill for advisors, leaders and alumni. Default false. */
  showRole?: boolean;
  /** Link to the member's profile (/u/<username>). Default true. */
  link?: boolean;
  /** Trailing meta, e.g. <RelativeTime date={…} />. */
  children?: React.ReactNode;
  className?: string;
};

const AVATAR_SIZE: Record<NonNullable<UserChipProps["size"]>, AvatarSize> = { xs: "xs", sm: "sm", md: "md" };

const ROLE_PILL: Partial<Record<Role, string>> = {
  admin: "bg-teal-soft text-teal-ink",
  leader: "bg-sun-soft text-sun-ink",
  alumni: "bg-grape-soft text-grape-ink",
  guest: "bg-ink-soft text-muted-foreground",
};

/**
 * Avatar + display name + @username, linking to the profile. Never shows emails or real names.
 *
 *   <UserChip user={post.author} showRole><RelativeTime date={post.createdAt} /></UserChip>
 */
export function UserChip({
  user,
  size = "sm",
  showUsername = true,
  showRole = false,
  link = true,
  children,
  className,
}: UserChipProps) {
  const pill = showRole && user.role ? ROLE_PILL[user.role] : undefined;
  const text = size === "xs" ? "text-xs" : size === "md" ? "text-[0.9375rem]" : "text-sm";

  const name = (
    <>
      <UserAvatar avatar={user.avatar} size={AVATAR_SIZE[size]} role={user.role} />
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
        <span className="truncate font-medium text-foreground">{user.displayName}</span>
        {showUsername && <span className="truncate text-muted-foreground">@{user.username}</span>}
      </span>
    </>
  );

  return (
    <span data-slot="user-chip" className={cn("inline-flex max-w-full min-w-0 items-center gap-2", text, className)}>
      {link ? (
        <Link
          href={`/u/${encodeURIComponent(user.username)}`}
          className="group/chip inline-flex min-w-0 items-center gap-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&_.font-medium]:underline-offset-4 hover:[&_.font-medium]:underline"
        >
          {name}
        </Link>
      ) : (
        <span className="inline-flex min-w-0 items-center gap-2">{name}</span>
      )}
      {pill && user.role && (
        <span className={cn("shrink-0 rounded-full px-1.5 py-px text-[0.6875rem] leading-4 font-semibold", pill)}>
          {user.role === "admin" ? "Advisor" : ROLE_LABELS[user.role].replace("Student ", "")}
        </span>
      )}
      {children && <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-muted-foreground">{children}</span>}
    </span>
  );
}
