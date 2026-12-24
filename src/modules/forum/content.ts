import type { Tone } from "@/lib/tones";

/**
 * Boards that closed: official news moved to the announcements module in M6. Discussions already there stay
 * readable, nothing new can be posted, and an empty board isn't listed.
 */
export const RETIRED_CATEGORIES: readonly string[] = ["announcements"];

/** The forum's categories (seeded by slug in every environment; descriptions are original). */
export const FORUM_CATEGORIES: readonly {
  slug: string;
  name: string;
  description: string;
  emoji: string;
  tone: Tone;
  sort: number;
  staffOnlyThreads: boolean;
}[] = [
  {
    slug: "introductions",
    name: "Introductions",
    description: "New here? Say hello and share one thing you hope to try this term.",
    emoji: "waving-hand",
    tone: "sun",
    sort: 20,
    staffOnlyThreads: false,
  },
  {
    slug: "speech-practice",
    name: "Speech Practice",
    description: "Swap warm-ups, speaking tips, and ideas for your next talk.",
    emoji: "microphone",
    tone: "grape",
    sort: 30,
    staffOnlyThreads: false,
  },
  {
    slug: "writing-workshop",
    name: "Writing Workshop",
    description: "Set writing goals, ask for revision ideas, and celebrate finished drafts.",
    emoji: "writing-hand",
    tone: "berry",
    sort: 40,
    staffOnlyThreads: false,
  },
  {
    slug: "civic-ideas",
    name: "Civic Ideas",
    description: "Talk through local issues, how government works, and ways to improve our community.",
    emoji: "classical-building",
    tone: "sky",
    sort: 50,
    staffOnlyThreads: false,
  },
  {
    slug: "volunteering-projects",
    name: "Volunteering & Projects",
    description: "Plan service projects and trade notes on helping out around Bellevue.",
    emoji: "handshake",
    tone: "leaf",
    sort: 60,
    staffOnlyThreads: false,
  },
  {
    slug: "lounge",
    name: "Lounge",
    description: "Friendly off-topic chat: good books, fun facts, and small wins.",
    emoji: "hot-beverage",
    tone: "teal",
    sort: 70,
    staffOnlyThreads: false,
  },
];

/** Development-only demo conversation (fixed ids keep the seed idempotent). */
export const DEMO_WELCOME = {
  threadId: "5f0f3c2e-8a51-4d3b-9b8e-2c7d1a6e4f10",
  replyId: "8c1e7b2a-3d4f-4a6b-a5c8-9e0f1d2b3c4d",
  title: "Welcome! Introduce yourself here",
  body: [
    "Hi everyone, and welcome to the Civic Voices forum!",
    "",
    "This is our space to get to know each other between meetings. Reply with:",
    "",
    "- the name you'd like us to use (first name + last initial is perfect)",
    "- your grade",
    "- one thing you want to practice this term — speaking, writing, or getting involved",
    "",
    "Please keep personal details like phone numbers, addresses, and social media handles off the forum. See you on Tuesday!",
  ].join("\n"),
  reply:
    "Hi! I'm in 8th grade and I want to get more comfortable speaking without notes. Table Topics sounds scary but fun — I'm going to try one this week.",
} as const;
