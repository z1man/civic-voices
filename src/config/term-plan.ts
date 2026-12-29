/**
 * What happens at each meeting this term. Titles and summaries are public (schedule, home page, calendar feed), so they
 * never name a guest: people are announced once they have confirmed. The agenda of a meeting is in
 * `content/meetings/<date>.md` and only for members. The meetings seed copies both into meetings nobody on staff has
 * edited. Client-safe.
 */
import type { EmojiName } from "@/lib/emoji-manifest";
import type { Tone } from "@/lib/tones";

export type TermSession = {
  /** A date of `CLUB.schedule`. */
  date: string;
  title: string;
  summary: string;
  /** Someone from outside the club is invited. */
  guest?: true;
};

export type TermUnit = {
  id: string;
  title: string;
  goal: string;
  emoji: EmojiName;
  tone: Tone;
  sessions: readonly TermSession[];
};

export const TERM_PLAN: readonly TermUnit[] = [
  {
    id: "confidence",
    title: "Communication and confidence",
    goal: "Get comfortable speaking up, thinking on your feet, and winning people over.",
    emoji: "microphone",
    tone: "coral",
    sessions: [
      { date: "2027-01-05", title: "Kickoff and quick debates", summary: "Meet the group, try a few silly mini-debates, and help choose what we do this term." },
      { date: "2027-01-12", title: "Slide karaoke", summary: "Give a short talk with slides you have never seen, and answer surprise questions." },
      { date: "2027-01-19", title: "Pitch challenge", summary: "Invent a product or a fix for an everyday problem, and win over the investors." },
      { date: "2027-01-26", title: "Communication at work", summary: "Find out how professionals explain ideas and get others on board, then try it.", guest: true },
    ],
  },
  {
    id: "debate",
    title: "Debate and critical thinking",
    goal: "Build arguments that hold up, test the evidence, and understand the other side.",
    emoji: "speech-balloon",
    tone: "grape",
    sessions: [
      { date: "2027-02-09", title: "Debate tournament", summary: "Short debates on funny and serious questions. Halfway through, everyone switches sides." },
      { date: "2027-02-23", title: "Misinformation detective", summary: "Hunt for shaky claims, misleading graphs, and weak arguments, then repair one." },
      { date: "2027-03-02", title: "Speech and debate workshop", summary: "Work on structure, delivery, and rebuttals, and get ready for a contest.", guest: true },
    ],
  },
  {
    id: "community",
    title: "Community engagement and advocacy",
    goal: "Pick a cause, speak up for it, and start a project that really helps.",
    emoji: "handshake",
    tone: "leaf",
    sessions: [
      { date: "2027-03-09", title: "Community problem-solving challenge", summary: "Bring a problem you see around you. Together we choose one cause to support." },
      { date: "2027-03-16", title: "Advocacy workshop", summary: "Turn our cause into a speech, an essay, a poster, or a contest entry." },
      { date: "2027-03-23", title: "Conversation with a nonprofit", summary: "Interview someone who does this work, and ask what would really help.", guest: true },
      { date: "2027-03-30", title: "Community service project: part 1", summary: "Start a small project that a community partner needs." },
    ],
  },
  {
    id: "leadership",
    title: "Civic leadership and connections",
    goal: "See how decisions get made, and practice making them together.",
    emoji: "classical-building",
    tone: "teal",
    sessions: [
      { date: "2027-04-06", title: "Mayor for a day", summary: "Run a made-up city, divide its budget, and deal with a surprise." },
      { date: "2027-04-20", title: "Conversation with a community leader", summary: "Ask about public service and hard decisions, and get feedback on our city budget.", guest: true },
      { date: "2027-04-27", title: "Diplomacy simulation", summary: "Represent a made-up country in a crisis, negotiate, and write an agreement." },
    ],
  },
  {
    id: "action",
    title: "Technology, society, and action",
    goal: "Talk about the technology around us, finish our project, and celebrate.",
    emoji: "light-bulb",
    tone: "sky",
    sessions: [
      { date: "2027-05-04", title: "AI and society workshop", summary: "Discuss how AI affects school, work, and trust, and write our own guidelines.", guest: true },
      { date: "2027-05-11", title: "Community service project: part 2", summary: "Finish what we started in March, or take on a second small project." },
      { date: "2027-05-18", title: "Showcase preparation", summary: "Look back at the term, choose what to show, and rehearse." },
      { date: "2027-05-25", title: "Final showcase and celebration", summary: "Present our work, thank each other, and play the term's favorite games." },
    ],
  },
];

/** The planned session on a date, or undefined for an ordinary meeting. */
export function plannedSession(date: string): TermSession | undefined {
  return TERM_PLAN.flatMap((unit) => unit.sessions).find((session) => session.date === date);
}
