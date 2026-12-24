/** Class limits, enums and labels shared by the teacher and student sides. Client-safe. */
import type { EmojiName } from "@/lib/emoji-manifest";
import type { Tone } from "@/lib/tones";

export const CLASS_STATUSES = ["draft", "active", "archived"] as const;
export type ClassStatus = (typeof CLASS_STATUSES)[number];

export const CLASS_STATUS_META: Record<ClassStatus, { label: string; tone: Tone; hint: string }> = {
  draft: { label: "Draft", tone: "ink", hint: "Only its teachers can see it." },
  active: { label: "Active", tone: "leaf", hint: "Students can take part." },
  archived: { label: "Archived", tone: "sun", hint: "Read-only: students can look back, but nothing new can be turned in." },
};

/** How students get in. `open`: anyone in the club; `code`: with the join code; `closed`: added by a teacher. */
export const ENROLLMENT_MODES = ["open", "code", "closed"] as const;
export type EnrollmentMode = (typeof ENROLLMENT_MODES)[number];

export const ENROLLMENT_META: Record<EnrollmentMode, { label: string; hint: string }> = {
  open: { label: "Open to every member", hint: "Members can join from the Classes page." },
  code: { label: "Join with a code", hint: "Members need the class code you share." },
  closed: { label: "Added by a teacher", hint: "Only teachers can add students." },
};

export type ClassMemberRole = "teacher" | "student";

export type SessionStatus = "scheduled" | "cancelled";

export const ATTENDANCE_STATUSES = ["present", "late", "excused", "absent"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_META: Record<AttendanceStatus, { label: string; tone: Tone }> = {
  present: { label: "Present", tone: "leaf" },
  late: { label: "Late", tone: "sun" },
  excused: { label: "Excused", tone: "sky" },
  absent: { label: "Absent", tone: "coral" },
};

/**
 * What a material is. `link` opens an external https site (`url`), `page` is a Markdown handout (`body`), the
 * rest point at something in the app (`href`).
 */
export const MATERIAL_KINDS = ["page", "link", "course", "lesson", "quiz", "resource"] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];

/** Kinds that point at something in the app, which can be unpublished later. */
export type LibraryKind = Exclude<MaterialKind, "page" | "link">;
export const isLibraryKind = (kind: MaterialKind): kind is LibraryKind => kind !== "page" && kind !== "link";

export const MATERIAL_META: Record<MaterialKind, { label: string; emoji: EmojiName; tone: Tone }> = {
  page: { label: "Handout", emoji: "bookmark-tabs", tone: "berry" },
  link: { label: "Link", emoji: "globe", tone: "sky" },
  course: { label: "Course", emoji: "graduation-cap", tone: "teal" },
  lesson: { label: "Lesson", emoji: "open-book", tone: "teal" },
  quiz: { label: "Quiz", emoji: "clipboard", tone: "sun" },
  resource: { label: "Library resource", emoji: "books", tone: "leaf" },
};

export const ASSIGNMENT_KINDS = ["writing", "speech", "reading", "project", "reflection"] as const;
export type AssignmentKind = (typeof ASSIGNMENT_KINDS)[number];

export const ASSIGNMENT_KIND_META: Record<AssignmentKind, { label: string; emoji: EmojiName; tone: Tone }> = {
  writing: { label: "Writing", emoji: "writing-hand", tone: "berry" },
  speech: { label: "Speech", emoji: "microphone", tone: "coral" },
  reading: { label: "Reading", emoji: "open-book", tone: "teal" },
  project: { label: "Project", emoji: "puzzle-piece", tone: "grape" },
  reflection: { label: "Reflection", emoji: "thought-balloon", tone: "sky" },
};

/** `closed` keeps the assignment visible but stops new work from being turned in. */
export const ASSIGNMENT_STATUSES = ["draft", "published", "closed"] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

/** `draft`: only the student sees it. `submitted`: the teacher can grade it. `returned`: the grade is visible. */
export type SubmissionStatus = "draft" | "submitted" | "returned";

export const CLASS_TONES = ["teal", "coral", "sun", "leaf", "sky", "grape", "berry"] as const satisfies readonly Tone[];

export const CLASS_EMOJIS = [
  "school",
  "microphone",
  "writing-hand",
  "classical-building",
  "newspaper",
  "megaphone",
  "light-bulb",
  "books",
  "globe",
  "brain",
  "speech-balloon",
  "handshake",
] as const satisfies readonly EmojiName[];

export const CLASS_LIMITS = {
  title: 80,
  summary: 200,
  description: 6000,
  scheduleNote: 80,
  location: 120,
  url: 500,
  reason: 300,
  capacity: 200,
  sessionTitle: 100,
  sessionNotes: 8000,
  materialTitle: 120,
  materialDescription: 300,
  materialBody: 12_000,
  assignmentTitle: 120,
  instructions: 8000,
  points: 1000,
  submission: 20_000,
  feedback: 4000,
  update: 4000,
} as const;

/** The online room opens this long before a session starts. */
export const ROOM_OPENS_MINUTES = 15;
