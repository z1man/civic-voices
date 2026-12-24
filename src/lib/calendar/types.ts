/**
 * Calendar contract. Every module with dated things (meetings, class sessions, due dates, events) exports a
 * `calendarSource` from `src/modules/<id>/calendar-source.ts`; the registry is `src/modules/calendar/sources.ts`.
 * The unified calendar, the hub's "Your week" and the next-up card all read through it. Client-safe types.
 */
import type { SessionUser } from "@/lib/auth/types";
import type { EmojiName } from "@/lib/emoji-manifest";
import type { Tone } from "@/lib/tones";

export const CALENDAR_KINDS = ["class", "meeting", "event", "deadline"] as const;
export type CalendarKind = (typeof CALENDAR_KINDS)[number];

export const CALENDAR_KIND_META: Record<CalendarKind, { label: string; plural: string; tone: Tone; emoji: EmojiName }> = {
  class: { label: "Class", plural: "Classes", tone: "grape", emoji: "school" },
  meeting: { label: "Meeting", plural: "Meetings", tone: "coral", emoji: "raising-hands" },
  event: { label: "Event", plural: "Events", tone: "sun", emoji: "confetti-ball" },
  deadline: { label: "Due", plural: "Due dates", tone: "sky", emoji: "bookmark-tabs" },
};

export type CalendarItem = {
  /** Stable, unique across sources, e.g. "meeting:2027-01-05" or "class-session:<id>". */
  key: string;
  kind: CalendarKind;
  title: string;
  startsAt: Date;
  /** Null for a point in time (a due date). */
  endsAt: Date | null;
  /** Where the member goes to act on it. */
  href: string;
  /** One short plain-text line: the class name, the place. Never private data about other people. */
  detail: string | null;
  status: "scheduled" | "cancelled" | "done";
  /** The viewer's own state, e.g. "Going", "Signed up", "Waitlist", "Turned in", "Missing". */
  badge: string | null;
};

export type CalendarRange = {
  from: Date;
  /** Exclusive. */
  to: Date;
};

export type CalendarSource = {
  /** Module id, used in logs. */
  id: string;
  /**
   * Items that overlap `range` and that `viewer` may see, any order. Only return what is relevant to the
   * viewer: every club meeting and published event, but only their own classes and assignments.
   */
  list(viewer: SessionUser, range: CalendarRange): Promise<CalendarItem[]>;
};
