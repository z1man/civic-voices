/**
 * Public-site copy shared by several pages (home, about, join, FAQ). Facts come only from `CLUB`
 * (src/config/club.ts) and the platform's documented safety rules (docs/ARCHITECTURE.md § Safety).
 * Client-safe; plain strings so the same text can feed JSON-LD.
 */
import { CLUB } from "@/config/club";
import type { Tone } from "@/lib/tones";
import { daysOffLabel, termRangeLabel } from "./schedule";

const { schedule, advisor, studentLeader, grades } = CLUB;
const city = CLUB.city.split(",")[0];
/** "February 2, February 16, and April 13" */
const daysOff = daysOffLabel();

/** Mailto link for the advisor with a prefilled subject. The address itself is never printed. */
export function advisorMailto(subject = `${CLUB.name} question`): string {
  return `mailto:${advisor.email}?subject=${encodeURIComponent(subject)}`;
}

/** Splits `CLUB.description` into its sentences (used for ledes and the About story). */
export const DESCRIPTION_SENTENCES: string[] = CLUB.description.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [CLUB.description];

/** Short lede used under the home hero and in metadata. */
export const CLUB_LEDE = `${CLUB.name} helps students build confidence in ${CLUB.focus} — through debates, simulations, conversations with guests, and volunteering in ${city}.`;

/** The mission statement, from the closing sentence of the club description. */
export const MISSION_STATEMENT = DESCRIPTION_SENTENCES.at(-1)?.replace(/^The club provides/, `${CLUB.name} is`) ?? CLUB.tagline;

export type PillarArt = { emoji: string; tone: Tone; detail: string; hub: { label: string; emoji: string }[] };

/** Art, a fact-based detail line, and related members-hub spaces for each `CLUB.pillars` entry. */
export const PILLAR_ART: Record<string, PillarArt> = {
  speak: {
    emoji: "microphone",
    tone: "coral",
    detail: "Speeches, pitches, and quick games, in a supportive space.",
    hub: [
      { label: "Speech Studio", emoji: "microphone" },
      { label: "Live Quiz", emoji: "high-voltage" },
      { label: "Classes", emoji: "school" },
    ],
  },
  think: {
    emoji: "light-bulb",
    tone: "grape",
    detail: "Debates, simulations, and practical writing, from op-eds to letters.",
    hub: [
      { label: "Courses", emoji: "graduation-cap" },
      { label: "Writing Lab", emoji: "memo" },
      { label: "Forum", emoji: "speech-balloon" },
    ],
  },
  connect: {
    emoji: "raising-hands",
    tone: "sun",
    detail: "Student-led conversations and workshops, featuring guests from the AWS technical writing team.",
    hub: [
      { label: "Meetings", emoji: "raising-hands" },
      { label: "Events", emoji: "confetti-ball" },
      { label: "Q&A", emoji: "red-question-mark" },
    ],
  },
  serve: {
    emoji: "handshake",
    tone: "leaf",
    detail: `Volunteering opportunities in ${city} through connections with former ${city} Mayor Conrad Lee.`,
    hub: [
      { label: "Volunteer", emoji: "handshake" },
      { label: "Resources", emoji: "books" },
      { label: "Blog Studio", emoji: "newspaper" },
    ],
  },
};

export type SafetyPromise = { id: string; title: string; text: string };

/** The club's safety promise, shared by the home, about, and join pages. */
export const SAFETY_PROMISES: SafetyPromise[] = [
  {
    id: "invite-only",
    title: "Invite-only",
    text: "Every account starts with an invite code from the club. There is no public sign-up.",
  },
  {
    id: "no-emails-photos",
    title: "No student emails or photos",
    text: "Members join with a username — never an email address, phone number, or photo. Avatars are 3D emoji.",
  },
  {
    id: "moderated",
    title: "Moderated with care",
    text: "A word filter and the club's moderators keep posts kind and safe, and anyone can report a post.",
  },
  {
    id: "no-dms",
    title: "No direct messages",
    text: "There are no private messages between members. Conversations happen in moderated, members-only spaces.",
  },
  {
    id: "private-progress",
    title: "Private progress",
    text: "Quiz scores, course progress, and attendance stay private. Leaderboards are opt-in.",
  },
  {
    id: "parent-permission",
    title: "Parent permission under 13",
    text: `Members under 13 can learn right away, and can post once ${advisor.name} confirms a parent or guardian's permission.`,
  },
];

export type ClubValue = { title: string; text: string; emoji: string; tone: Tone };

/** What the club values — drawn from the club description. */
export const CLUB_VALUES: ClubValue[] = [
  {
    title: "Every voice counts",
    text: "Confidence grows with practice. We make room for quiet voices and bold ones alike.",
    emoji: "loudspeaker",
    tone: "coral",
  },
  {
    title: "Curious about other views",
    text: "We explore the issues that matter to us and consider different perspectives before we decide.",
    emoji: "thinking-face",
    tone: "sky",
  },
  {
    title: "Kind and supportive",
    text: "Feedback is specific and generous. The club is a supportive space where everyone can grow.",
    emoji: "sparkling-heart",
    tone: "berry",
  },
  {
    title: "Here for our community",
    text: `We use our voices to make a positive impact in ${city}.`,
    emoji: "cityscape",
    tone: "leaf",
  },
];

export type FaqLink = { label: string; href: string };
export type FaqItem = { id: string; question: string; answer: string; links?: FaqLink[] };
export type FaqGroup = { id: string; title: string; emoji: string; tone: Tone; items: FaqItem[] };

const MAIL_ADVISOR: FaqLink = { label: `Email ${advisor.name}`, href: advisorMailto() };

export const FAQ_GROUPS: FaqGroup[] = [
  {
    id: "club",
    title: "About the club",
    emoji: "speech-balloon",
    tone: "teal",
    items: [
      {
        id: "what-is",
        question: `What is ${CLUB.name}?`,
        answer: `${CLUB.name} is a student club at ${CLUB.school} that helps students build confidence in ${CLUB.focus}. ${MISSION_STATEMENT}`,
        links: [{ label: "About the club", href: "/about" }],
      },
      {
        id: "activities",
        question: "What does the club do?",
        answer: `Speaking games, debates, a made-up city with a real budget problem, workshops featuring guests from the AWS technical writing team, and a project for our community. Members also explore volunteering opportunities in ${city} through connections with former ${city} Mayor Conrad Lee.`,
        links: [{ label: "What happens at each meeting", href: "/schedule#plan" }],
      },
      {
        id: "leaders",
        question: "Who runs the club?",
        answer: `${advisor.name} is the club ${advisor.title.toLowerCase()}, and ${studentLeader.name} is the ${studentLeader.title.toLowerCase()}.`,
        links: [MAIL_ADVISOR],
      },
      {
        id: "experience",
        question: "Do I need experience with public speaking or debate?",
        answer:
          "No. The club is about building confidence, step by step, in a supportive space — wherever you're starting from.",
      },
    ],
  },
  {
    id: "joining",
    title: "Joining",
    emoji: "ticket",
    tone: "coral",
    items: [
      {
        id: "who-can-join",
        question: "Who can join?",
        answer: `Students in grades ${grades.min}–${grades.max} at ${CLUB.school}.`,
      },
      {
        id: "how-to-join",
        question: "How do I join?",
        answer: `Talk to ${advisor.name}, the club ${advisor.title.toLowerCase()}, to get an invite code. Then create your account with that code — it takes about a minute, and we never ask for your email or a photo.`,
        links: [
          { label: "How joining works", href: "/join" },
          { label: "I have a code", href: "/signup" },
        ],
      },
      {
        id: "how-to-use",
        question: "How do I use the website?",
        answer: "The user guide shows every step with pictures. It has a part for families, for students, for student leaders, and for the advisor.",
        links: [{ label: "User guide", href: "/guide" }],
      },
      {
        id: "families",
        question: "I'm a parent or guardian. How can I learn more?",
        answer: `The privacy notice explains, in plain language, what we collect and who can see it. For anything else, email ${advisor.name}.`,
        links: [{ label: "Privacy notice", href: "/privacy" }, MAIL_ADVISOR],
      },
    ],
  },
  {
    id: "meetings",
    title: "Meetings",
    emoji: "calendar",
    tone: "sun",
    items: [
      {
        id: "when-where",
        question: "When and where does the club meet?",
        answer: `${schedule.weekdayLabel}, ${schedule.timeLabel}, at ${schedule.location} — from ${termRangeLabel()}.`,
        links: [{ label: "See every date", href: "/schedule" }],
      },
      {
        id: "holidays",
        question: "What about school holidays?",
        answer: `${daysOff ? `There is no meeting on ${daysOff}. ` : ""}If a date changes, the schedule page shows it.`,
        links: [{ label: "Meeting schedule", href: "/schedule" }],
      },
      {
        id: "calendar",
        question: "Can I add the dates to my calendar?",
        answer: "Yes. Use the “Add to calendar” link on the schedule page to add every meeting and public event at once.",
        links: [{ label: "Meeting schedule", href: "/schedule" }, { label: "Upcoming events", href: "/events" }],
      },
    ],
  },
  {
    id: "hub",
    title: "The members hub",
    emoji: "house",
    tone: "grape",
    items: [
      {
        id: "whats-inside",
        question: "What's in the members hub?",
        answer:
          "Classes with live sessions and assignments, self-paced courses with certificates, practice quizzes, a speech studio, a writing lab, a moderated forum and Q&A, a resource library, events, meeting tools, and volunteering.",
        links: [{ label: "Browse the courses", href: "/courses" }],
      },
      {
        id: "progress-private",
        question: "Can other members see my scores and progress?",
        answer:
          `No. Scores in practice quizzes are only for you. ${advisor.name} sees totals, such as how many lessons you finished, and your volunteer hours. The host of a live quiz sees how its players did, and club leaders see who came to meetings and events. Class work and grades are for you, that class's teachers, and ${advisor.name}. Leaderboards are opt-in and off by default.`,
      },
      {
        id: "accessibility",
        question: "Does the site work on phones, with a keyboard, or with a screen reader?",
        answer: `Yes. We build it to work on small screens, with a keyboard and with screen readers, and it follows your device's settings for dark mode and reduced motion. If something gets in your way, tell ${advisor.name} or use the Feedback button in the members hub, and we'll fix it.`,
      },
    ],
  },
  {
    id: "safety",
    title: "Safety & privacy",
    emoji: "shield",
    tone: "leaf",
    items: [
      {
        id: "emails-photos",
        question: "Do you collect student emails or photos?",
        answer:
          "No. Students sign up with a username and a display name — no email address, phone number, or photo. Avatars are made from 3D emoji.",
        links: [{ label: "Privacy notice", href: "/privacy" }],
      },
      {
        id: "messages",
        question: "Can members message each other privately?",
        answer: "No. There are no direct messages. Discussions happen in moderated, members-only spaces.",
      },
      {
        id: "under-13",
        question: "What about students under 13?",
        answer: `They can read and learn right away. Posting and turning in class work open once ${advisor.name} has a parent's or guardian's permission in writing: an email or a signed note.`,
        links: [{ label: `Email ${advisor.name}`, href: advisorMailto("Parent permission") }],
      },
      {
        id: "report",
        question: "How do I report a problem?",
        answer: `Use the Report button on any post, or talk to ${advisor.name} or a club leader. Reports go to the club's moderators.`,
        links: [{ label: "Community guidelines", href: "/guidelines" }],
      },
      {
        id: "delete",
        question: "How can an account be deleted?",
        answer: `Email ${advisor.name}. Deleting an account permanently removes it along with its posts and progress.`,
        links: [MAIL_ADVISOR],
      },
    ],
  },
];

/** Questions featured on the home page. */
export const FAQ_TEASER_IDS = ["who-can-join", "how-to-join", "when-where", "emails-photos"] as const;

export function findFaqItems(ids: readonly string[]): FaqItem[] {
  const all = FAQ_GROUPS.flatMap((g) => g.items);
  return ids.map((id) => all.find((item) => item.id === id)).filter((item): item is FaqItem => Boolean(item));
}
