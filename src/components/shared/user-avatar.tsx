import { Emoji } from "@/components/shared/emoji";
import { DEFAULT_AVATAR, ROLE_LABELS, type AvatarConfig, type Role } from "@/lib/auth/types";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const SIZES: Record<AvatarSize, { box: string; emoji: number; ring: string }> = {
  xs: { box: "size-6", emoji: 16, ring: "ring-[1.5px] ring-offset-1" },
  sm: { box: "size-8", emoji: 21, ring: "ring-2 ring-offset-1" },
  md: { box: "size-10", emoji: 27, ring: "ring-2 ring-offset-2" },
  lg: { box: "size-14", emoji: 38, ring: "ring-2 ring-offset-2" },
  xl: { box: "size-20", emoji: 54, ring: "ring-[3px] ring-offset-[3px]" },
  "2xl": { box: "size-28", emoji: 76, ring: "ring-4 ring-offset-4" },
};

/** Roles that get a ring when `role` is passed. Members, alumni and guests stay plain. */
const ROLE_RING: Partial<Record<Role, string>> = {
  admin: "ring-teal",
  leader: "ring-sun",
};

export type UserAvatarProps = {
  /** Generated avatar (emoji + color). Falls back to the default fox. Students never upload photos. */
  avatar?: AvatarConfig | null;
  size?: AvatarSize;
  /** Display name — when given the avatar is announced as the name; otherwise it is decorative. */
  name?: string;
  /** Shows a role ring for advisors (teal) and student leaders (sun). */
  role?: Role;
  className?: string;
};

/**
 * Circular generated avatar: tone-colored disc + Fluent emoji. Server- and client-safe.
 *
 *   <UserAvatar avatar={user.avatar} name={user.displayName} role={user.role} size="lg" />
 */
export function UserAvatar({ avatar, size = "md", name, role, className }: UserAvatarProps) {
  const config = avatar ?? DEFAULT_AVATAR;
  const s = SIZES[size];
  const ringClass = role ? ROLE_RING[role] : undefined;

  return (
    <span
      role={name ? "img" : undefined}
      aria-label={name ? (ringClass && role ? `${name} (${ROLE_LABELS[role]})` : name) : undefined}
      aria-hidden={name ? undefined : true}
      data-slot="user-avatar"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full select-none",
        "shadow-[inset_0_-2px_0_rgb(0_0_0/0.06),inset_0_1px_0_rgb(255_255_255/0.45)] dark:shadow-[inset_0_-2px_0_rgb(0_0_0/0.2)]",
        tone(config.color).tint,
        s.box,
        ringClass && cn(s.ring, ringClass, "ring-offset-background"),
        className,
      )}
    >
      <Emoji
        name={config.emoji}
        size={s.emoji}
        decorative
        className="translate-y-[4%] drop-shadow-[0_1px_1px_rgb(0_0_0/0.14)]"
      />
    </span>
  );
}
