/**
 * Writing Lab constants, labels and coaching copy. Client-safe, and imported by `schema.ts`, so keep runtime
 * imports out of this file.
 */
import type { EmojiName } from "@/lib/emoji";
import type { Tone } from "@/lib/tones";

export const WRITING_GENRES = ["persuasive", "narrative", "informative", "technical", "reflective", "speech"] as const;
export type WritingGenre = (typeof WRITING_GENRES)[number];

/** `drafting`: private. `sharing`: a frozen version is out for feedback. `finished`: done and read-only until reopened. */
export const WRITING_STAGES = ["drafting", "sharing", "finished"] as const;
export type WritingStage = (typeof WRITING_STAGES)[number];

/** Moderation/report types. A shared piece is identified by its version id, so what a moderator judges never changes. */
export const WRITING_SHARE_TYPE = "writing_share";
export const WRITING_REVIEW_TYPE = "writing_review";
export type WritingContentType = typeof WRITING_SHARE_TYPE | typeof WRITING_REVIEW_TYPE;

export const WRITING_LIMITS = {
  titleMin: 3,
  title: 120,
  /** Same limit as the blog, so a finished piece always fits in Blog Studio. */
  body: 20_000,
  /** Drafts one member can keep. */
  drafts: 100,
  /** Versions kept per draft (the shared one is never dropped). */
  versions: 20,
  versionNote: 120,
  /** "What should readers look for?" */
  focus: 300,
  /** Words a piece needs before it can go to readers. */
  shareMinWords: 30,
  /** Pieces one member can have with readers at the same time. */
  sharedAtOnce: 5,
  targetMin: 50,
  targetMax: 3000,
  reviewMin: 10,
  review: 1000,
} as const;

export const DRAFTS_PER_PAGE = 12;
export const SHARED_PER_PAGE = 12;
export const GIVEN_PER_PAGE = 10;

export const WORDS_PER_MINUTE_READ = 200;
export const WORDS_PER_MINUTE_SAY = 130;

export type GenreMeta = {
  label: string;
  /** Used in sentences: "Tips for a story". */
  noun: string;
  description: string;
  emoji: EmojiName;
  tone: Tone;
  defaultTarget: number;
  /** Coaching for the writer (shown when there is no prompt, or under the prompt's own tips). */
  tips: readonly string[];
  /** Questions that help a reader give specific feedback. */
  readerCues: readonly string[];
};

export const GENRE_META: Record<WritingGenre, GenreMeta> = {
  persuasive: {
    label: "Persuasive",
    noun: "a persuasive piece",
    description: "Change a mind or ask for action: op-eds, letters, and proposals.",
    emoji: "megaphone",
    tone: "coral",
    defaultTarget: 400,
    tips: [
      "Say what you want in the first paragraph, in one clear sentence.",
      "Give each reason its own paragraph, with an example or a fact you can check.",
      "Answer one fair objection. It shows you listened.",
      "End with a specific next step for your reader.",
    ],
    readerCues: [
      "Can you say the writer's main point in one sentence?",
      "Which reason convinced you most, and why?",
      "What would someone who disagrees ask?",
    ],
  },
  narrative: {
    label: "Story",
    noun: "a story",
    description: "Real or imagined: characters, scenes, and a change.",
    emoji: "open-book",
    tone: "grape",
    defaultTarget: 600,
    tips: [
      "Start close to the moment something changes.",
      "Give your main character something they want and something in the way.",
      "Use two or three senses, not only what things look like.",
      "Let the ending show what is different now.",
    ],
    readerCues: [
      "Where could you picture the scene most clearly?",
      "What does the main character want? Is it clear early on?",
      "Was there a moment you wanted to hear more about?",
    ],
  },
  informative: {
    label: "Informative",
    noun: "an informative piece",
    description: "Explain something true so a reader really gets it.",
    emoji: "light-bulb",
    tone: "sky",
    defaultTarget: 450,
    tips: [
      "Tell readers early what they'll understand by the end.",
      "Group facts that belong together, and give each group a heading.",
      "Explain a new word the first time you use it.",
      "Name your sources so readers can check them.",
    ],
    readerCues: [
      "What did you learn that you didn't know before?",
      "Which part needs a little more explaining?",
      "Do the facts say where they came from?",
    ],
  },
  technical: {
    label: "How-to",
    noun: "a how-to guide",
    description: "Steps, guides, and checklists someone can follow.",
    emoji: "clipboard",
    tone: "teal",
    defaultTarget: 300,
    tips: [
      "List what readers need before step one.",
      "Put one action in each step, and start it with a verb.",
      "Put a warning before the step it belongs to.",
      "Ask someone to follow your steps exactly, and watch where they stop.",
    ],
    readerCues: [
      "Could you follow this without asking a question?",
      "Is any step doing two things at once?",
      "What would help a first-timer most?",
    ],
  },
  reflective: {
    label: "Reflective",
    noun: "a reflective piece",
    description: "Look back on something and what it taught you.",
    emoji: "thought-balloon",
    tone: "berry",
    defaultTarget: 400,
    tips: [
      "Begin with one specific moment, not a summary.",
      "Write what you thought then, and what you think now.",
      "Share only what you're comfortable with other people reading.",
      "Finish with what you'll do differently.",
    ],
    readerCues: [
      "Which moment felt most specific and honest?",
      "What changed for the writer? Is it easy to find?",
      "Where did you want to know more about what they were thinking?",
    ],
  },
  speech: {
    label: "Speech",
    noun: "a speech",
    description: "Written to be heard out loud.",
    emoji: "microphone",
    tone: "sun",
    defaultTarget: 400,
    tips: [
      "Open with a question, a picture, or a short story.",
      "Keep sentences short enough to say in one breath.",
      "Repeat your main idea so listeners can hold on to it.",
      "Read it out loud with the timer in Speech Studio, then trim.",
    ],
    readerCues: [
      "Which line would you still remember an hour later?",
      "Read a paragraph out loud. Where did you trip?",
      "Is it clear what the speaker wants listeners to do or feel?",
    ],
  },
};

export type ReviewField = "glow" | "grow" | "question";

export type ReviewFieldMeta = {
  name: ReviewField;
  label: string;
  /** Explains the label next to a finished answer (the writer, the reviewer and moderators all see it). */
  received: string;
  hint: string;
  placeholder: string;
  /** Sentence starters: one click puts the words in the box. */
  starters: readonly string[];
  tone: Tone;
};

export const REVIEW_FIELDS: readonly ReviewFieldMeta[] = [
  {
    name: "glow",
    label: "Glow",
    received: "What works",
    hint: "One thing that works well, and where it happens.",
    placeholder: "Point to a line or a paragraph, and say what it does well.",
    starters: ["The strongest part was ", "I could really picture ", "It worked well when you "],
    tone: "sun",
  },
  {
    name: "grow",
    label: "Grow",
    received: "What to try next",
    hint: "One thing to try next. Talk about the writing, not the writer.",
    placeholder: "Name one spot and suggest something the writer could try there.",
    starters: ["One thing to try: ", "I got a little lost when ", "It could be even stronger if "],
    tone: "leaf",
  },
  {
    name: "question",
    label: "One question",
    received: "What the reader wondered",
    hint: "Something you're curious about after reading.",
    placeholder: "Ask something that would help the writer say more.",
    starters: ["What happened after ", "Why did you choose ", "What do you want readers to feel when "],
    tone: "sky",
  },
];

/** Writer-facing hints for the automatic text check (keys match `TextFlag` in `@/lib/moderation/filter`). */
export const FLAG_HINTS: Record<string, string> = {
  profanity: "Some words may not be right for club readers.",
  email: "It looks like there's an email address.",
  phone: "It looks like there's a phone number.",
  address: "It looks like there's a street address.",
  social: "It looks like there's a social media name or link.",
};

/** Lists on the "My desk" page. */
export const DRAFT_VIEWS = ["active", "finished", "all"] as const;
export type DraftView = (typeof DRAFT_VIEWS)[number];

/** Side panels of the editor (`?panel=`). */
export const WORKSPACE_PANELS = ["prompt", "feedback", "versions"] as const;
export type WorkspacePanel = (typeof WORKSPACE_PANELS)[number];
