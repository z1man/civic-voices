import type { StaticImageData } from "next/image";
import type { EmojiName } from "@/lib/emoji-manifest";
import type { Tone } from "@/lib/tones";

export type ChapterId = "visitors" | "students" | "leaders" | "advisor";

/** A screenshot made by `npm run guide -- pictures`. The numbers in it match the steps. */
export type GuidePicture = {
  image: StaticImageData;
  /** What it shows, in one sentence, for people who can't see it. */
  alt: string;
  /** Taken on a phone: shown next to the steps instead of below them. */
  phone?: boolean;
};

/** One thing a reader wants to do. Texts are Markdown; bold is only for words on the screen. */
export type GuideTask = {
  /** Its anchor on the page; unique within the topic. */
  id: string;
  /** What the reader wants to do: "Join a class". */
  title: string;
  /** One or two sentences: when they need this, or what it is for. */
  intro?: string;
  /** One action each, two to six of them. */
  steps?: string[];
  /** Things to do over some time, each explained elsewhere in the guide (with a link). Instead of `steps`. */
  checklist?: string[];
  picture?: GuidePicture;
  /** What they see or what happens afterwards. */
  result?: string;
  /** Good to know: limits, privacy, what to do when it doesn't work. */
  notes?: string[];
  /** Pages of the site, for people who are signed in. */
  links?: { label: string; href: string }[];
  /** Other words people type when they look for this. */
  keywords?: string;
};

export type GuideSection = {
  id: string;
  title: string;
  emoji: EmojiName;
  tone: Tone;
  /** One sentence for the overview card and the top of the page. */
  summary: string;
  /** Where the steps start, if that isn't the same in the whole chapter. Markdown. */
  before?: string;
  /** What members under 13 can't do here before a parent has agreed, after "You can": "turn in work". */
  under13?: string;
  tasks: GuideTask[];
};

export type GuideChapter = {
  id: ChapterId;
  /** Who it is for: "Students". */
  title: string;
  /** "Members and alumni" */
  audience: string;
  emoji: EmojiName;
  tone: Tone;
  summary: string;
  /** Where the steps start, for someone who opens one of its topics directly. Markdown. */
  before?: string;
  /** The first things to do, in order. `topic` is "section" or "section#task". */
  start: { title: string; text: string; topic: string }[];
  sections: GuideSection[];
};
