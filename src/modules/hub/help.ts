/**
 * Help topics for members, leaders and the advisor (client-safe). Answers are short Markdown and use the exact
 * words on the buttons, so update them together with the screens they describe. A topic can need a permission and
 * belongs to a module: it disappears when the module isn't live. `rewards.earn` means every member role, but not guests.
 */
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import type { Permission, SessionUser } from "@/lib/auth/types";
import type { EmojiName } from "@/lib/emoji-manifest";
import type { SearchQuery } from "@/lib/search/types";
import { meaningfulWords, wordFinder, wordsOf } from "@/lib/search/words";
import { plainText } from "@/lib/text";
import type { Tone } from "@/lib/tones";
import { isModuleLive, type ModuleId } from "@/modules/registry";

export type HelpTopic = {
  id: string;
  question: string;
  /** Markdown: a sentence or two, or up to five numbered steps. */
  answer: string;
  links?: { label: string; href: string }[];
  /** The task of the user guide that explains it step by step: "students/classes#join-class". */
  guide: string;
  /** Other words people type when they look for this. */
  keywords?: string;
  module?: ModuleId;
  needs?: Permission;
};

export type HelpGroup = { id: string; title: string; emoji: EmojiName; tone: Tone; needs?: Permission; topics: HelpTopic[] };

type Viewer = Pick<SessionUser, "role" | "banned" | "consentStatus">;

const advisor = CLUB.advisor.name;

const HELP: HelpGroup[] = [
  {
    id: "start",
    title: "Getting started",
    emoji: "compass",
    tone: "teal",
    topics: [
      {
        id: "first-steps",
        question: "Where do I start?",
        guide: "students/first-steps#screen",
        answer: "Open **My Hub**. It shows the next club meeting, your week (classes, events, and due dates), announcements, and where you left off.",
        links: [{ label: "My Hub", href: "/hub" }, { label: "Calendar", href: "/hub/calendar" }],
        keywords: "begin new home dashboard",
      },
      {
        id: "find-things",
        question: "How do I find something quickly?",
        guide: "students/first-steps#search",
        answer: "Press **Ctrl + K** (**⌘ K** on a Mac) or the **Search** button at the top. It looks through courses, your classes, announcements, events, resources, discussions, and pages.",
        links: [{ label: "Search", href: "/search" }],
        module: "search",
        keywords: "search shortcut command palette",
      },
      {
        id: "profile",
        question: "How do I change my name, avatar, or password?",
        guide: "students/first-steps#profile",
        answer: "Open your account menu (your avatar, top right) and choose **Settings**. Use your first name and last initial as your display name. Avatars are emoji, never photos.",
        links: [{ label: "Settings", href: "/hub/settings" }],
        keywords: "profile picture photo display name account theme dark mode",
      },
      {
        id: "xp",
        question: "What are XP, levels, and badges?",
        guide: "students/account#progress",
        answer: "You earn XP by learning and taking part, and it moves you up a level. Badges mark milestones, like your first class. Your progress is private; leaderboards only show people who opt in.",
        links: [{ label: "Achievements", href: "/hub/achievements" }],
        keywords: "points rewards streak trophy",
      },
      {
        id: "not-sent",
        question: "What if a message says something didn't go through?",
        guide: "students/account#errors",
        answer: "What you typed is still there. Check your connection and press the button again. If it says you're signed out, sign in again in another tab first. If it says the site was updated, copy your text and reload the page.",
        keywords: "error offline connection wifi internet lost signed out reload updated",
      },
      {
        id: "phone",
        question: "Can I put Civic Voices on my phone?",
        guide: "students/first-steps#phone",
        answer: "Yes. On an iPhone, open the site in Safari and choose the share button, a square with an arrow (it may be behind the button in the address bar). Then choose **Add to Home Screen**. On an Android phone, open it in Chrome, choose the three dots, then **Install and create shortcut** or **Install app**. It's the same site with its own icon.",
        keywords: "app install mobile home screen iphone android",
      },
    ],
  },
  {
    id: "learning",
    title: "Classes and learning",
    emoji: "graduation-cap",
    tone: "grape",
    topics: [
      {
        id: "class-or-course",
        question: "What's the difference between a class and a course?",
        guide: "students/courses#take-course",
        answer: "A **class** has a teacher, live sessions, and assignments with due dates. A **course** is a set of short lessons you take on your own, whenever you like. A class can follow a course.",
        links: [{ label: "Classes", href: "/classes" }, { label: "Courses", href: "/learn" }],
        module: "classes",
        needs: "rewards.earn",
      },
      {
        id: "join-class",
        question: "How do I join a class?",
        guide: "students/classes#join-class",
        answer: "1. Open **Classes**.\n2. Type the class code your teacher gave you, or pick a class that is open to everyone.\n3. Check that it's the right class, then choose **Join this class**.",
        links: [{ label: "Classes", href: "/classes" }],
        module: "classes",
        keywords: "code enroll sign up",
        needs: "rewards.earn",
      },
      {
        id: "attend-session",
        question: "How do I attend a live session?",
        guide: "students/classes#attend-session",
        answer: "Open the class and its session. If it's online, **Join class** appears 15 minutes before the start and opens your teacher's meeting room in a new tab. If it's in person, the page shows the place.",
        links: [{ label: "Classes", href: "/classes" }, { label: "Calendar", href: "/hub/calendar" }],
        module: "classes",
        keywords: "online meeting room video zoom teams link lesson",
        needs: "rewards.earn",
      },
      {
        id: "turn-in",
        question: "How do I turn in an assignment?",
        guide: "students/classes#turn-in",
        answer: "1. Open the assignment from your class, your calendar, or My Hub.\n2. Write your answer. It saves by itself. You can also add a link to your work.\n3. Choose **Turn in** and confirm.\n\nYou can **take it back** until your teacher returns it.",
        links: [{ label: "Classes", href: "/classes" }],
        module: "classes",
        keywords: "homework submit hand in work due late",
        needs: "rewards.earn",
      },
      {
        id: "who-sees-work",
        question: "Who can see my work and grades?",
        guide: "students/safety#visible",
        answer: `Only you, the teachers of that class, and ${advisor}. Classmates never see your work, scores, feedback, or attendance.`,
        module: "classes",
        keywords: "private privacy score feedback",
        needs: "rewards.earn",
      },
      {
        id: "certificate",
        question: "How do I get a certificate?",
        guide: "students/courses#certificate",
        answer: "Finish every lesson in a course. The course page then offers your certificate, which you can print or save. Anyone with its code can check that it's real; the check page never shows your name.",
        links: [{ label: "Courses", href: "/learn" }, { label: "Check a certificate", href: "/certificates" }],
        module: "learn",
        keywords: "diploma complete print proof",
      },
      {
        id: "drafts-private",
        question: "Who can read my drafts in the Writing Lab?",
        guide: "students/writing#ask-feedback",
        answer: "Only you, until you choose **Ask for feedback**. Then members can read that version (not later changes) once a moderator approves it, and you can take it back whenever you like.",
        links: [{ label: "Writing Lab", href: "/writing" }],
        module: "writing",
        keywords: "essay writing peer review private",
      },
      {
        id: "practice-speech",
        question: "How do I practice for a speech?",
        guide: "students/speech#time-speech",
        answer: "In the **Speech Studio** you can draw a topic, use the timer with green, yellow, and red lights, and keep a private log. You can invite a classmate to give you feedback on a speech.",
        links: [{ label: "Speech Studio", href: "/speech" }],
        module: "speech",
        keywords: "table topics timer speaking",
      },
    ],
  },
  {
    id: "taking-part",
    title: "Meetings, events, and service",
    emoji: "calendar",
    tone: "coral",
    topics: [
      {
        id: "whats-coming",
        question: "How do I see what's coming up?",
        guide: "students/hub#calendar",
        answer: "The **Calendar** has club meetings, your classes, due dates, and events. You can also add meetings and public events to your own calendar app.",
        links: [{ label: "Calendar", href: "/hub/calendar" }],
        module: "calendar",
        keywords: "schedule dates week month subscribe ics",
      },
      {
        id: "event-sign-up",
        question: "How do I sign up for an event?",
        guide: "students/meetings-events#sign-up",
        answer: "Open the event and choose **Sign up**. Some events keep a waitlist when they're full: choose **Join the waitlist**, and when a spot opens, the first person in line gets it and a notification. Plans changed? Choose **Cancel my spot** so someone else can come.",
        links: [{ label: "Events", href: "/hub/events" }],
        module: "events",
        keywords: "register waitlist spot workshop helper role",
        needs: "rewards.earn",
      },
      {
        id: "check-in",
        question: "How do I check in at a meeting or event?",
        guide: "students/meetings-events#check-in",
        answer: "Scan the QR code on the screen, or type the 6-character code. Forgot? A club leader can mark you present.",
        links: [{ label: "Meeting check-in", href: "/meetings/check-in" }, { label: "Event check-in", href: "/hub/events/check-in" }],
        module: "meetings",
        keywords: "attendance code qr present",
        needs: "rewards.earn",
      },
      {
        id: "suggest-event",
        question: "Can I suggest an event?",
        guide: "students/meetings-events#ideas",
        answer: "Yes. Share your idea on the event ideas page. Members vote for the ones they like, and leaders say which ones are planned.",
        links: [{ label: "Event ideas", href: "/hub/events/ideas" }],
        module: "events",
        keywords: "idea proposal activity vote",
        needs: "rewards.earn",
      },
      {
        id: "service-hours",
        question: "How do I log volunteer hours?",
        guide: "students/volunteering#log-hours",
        answer: `Open a volunteer listing and choose **Log hours here**, or add an entry on your hours page. ${advisor} approves them, and you can print a service record.`,
        links: [{ label: "My service hours", href: "/volunteer/hours" }, { label: "Opportunities", href: "/volunteer" }],
        module: "volunteer",
        keywords: "community service hours record",
        needs: "rewards.earn",
      },
    ],
  },
  {
    id: "sharing",
    title: "Asking and sharing",
    emoji: "speech-balloon",
    tone: "sky",
    topics: [
      {
        id: "ask",
        question: "Where do I ask a question?",
        guide: "students/discussions#ask-question",
        answer: "Use **Q&A** when there's an answer to find, and mark the best one as accepted. Use the **Forum** when you want to talk something through.",
        links: [{ label: "Ask a question", href: "/qa/ask" }, { label: "Forum", href: "/forum" }],
        module: "qa",
        keywords: "help discussion thread",
      },
      {
        id: "share-resource",
        question: "How do I share a useful link or guide?",
        guide: "students/resources#share",
        answer: "Open **Resources** and choose **Share a resource**. You can share a link or write a guide. A moderator checks it first, because links can lead anywhere.",
        links: [{ label: "Share a resource", href: "/resources/new" }],
        module: "resources",
        keywords: "library template website video",
        needs: "rewards.earn",
      },
      {
        id: "awaiting-approval",
        question: "Why does my post say “Awaiting approval”?",
        guide: "students/safety#approval",
        answer: "A moderator reads new posts before everyone can see them. You'll get a notification when yours is approved. If you edit it while it waits, the moderator reads the new version.",
        keywords: "pending moderation hidden",
        needs: "rewards.earn",
      },
      {
        id: "blog",
        question: "How do I write for the public blog?",
        guide: "students/blog#write-draft",
        answer: "Write a draft in **Blog Studio** and choose **Submit for review**. A reviewer publishes it or sends it back with a note. Only your display name appears on the blog.",
        links: [{ label: "Blog Studio", href: "/studio/blog" }],
        module: "blog",
        needs: "blog.write",
        keywords: "article publish story",
      },
    ],
  },
  {
    id: "safety",
    title: "Safety and your account",
    emoji: "shield",
    tone: "leaf",
    topics: [
      {
        id: "report",
        question: "Something feels wrong. What do I do?",
        guide: "students/safety#report",
        answer: `Use the **Report** button on the post, or talk to ${advisor} or a club leader. Reports are confidential: the person you report never sees who sent it. If someone is in danger, tell an adult you trust or call 911.`,
        links: [{ label: "Community guidelines", href: "/guidelines" }],
        keywords: "bully unkind unsafe harassment flag",
      },
      {
        id: "personal-info",
        question: "What should I never post?",
        guide: "students/safety#private",
        answer: "Full names, addresses, phone numbers, emails, social media accounts, passwords, or photos of people, yours or anyone else's.",
        links: [{ label: "Privacy notice", href: "/privacy" }],
        keywords: "personal information privacy private",
      },
      {
        id: "parent-permission",
        question: "Why can't I post yet?",
        guide: "visitors/join#under-13",
        answer: `If you're under 13, posting opens when ${advisor} confirms your parent's or guardian's permission. Until then you can read, take courses, and practice.`,
        keywords: "consent parent guardian under 13",
        needs: "rewards.earn",
      },
      {
        id: "forgot-password",
        question: "I (or a friend) forgot the password. What now?",
        guide: "visitors/join#forgot-password",
        answer: `We don't have your email, so there's no reset link. Ask ${advisor} for a temporary password, then choose a new one when you sign in.`,
        keywords: "reset login sign in locked",
      },
      {
        id: "broken",
        question: "Something on the site is broken, or I have an idea.",
        guide: "students/account#feedback",
        answer: "Press **Feedback** at the top of any page and tell us what happened. You can follow the answer on your feedback page.",
        links: [{ label: "My feedback", href: "/feedback" }],
        module: "feedback",
        needs: "feedback.submit",
        keywords: "bug error problem suggestion",
      },
    ],
  },
  {
    id: "leaders",
    title: "For club leaders",
    emoji: "megaphone",
    tone: "sun",
    needs: "content.moderate",
    topics: [
      {
        id: "start-class",
        question: "How do I start a class?",
        guide: "leaders/classes#create-class",
        answer: "1. In the admin console, open **Classes** and choose **New class**. **Follow a course** fills in the materials for you.\n2. Add sessions (one, or a weekly series) and assignments.\n3. On the Overview tab, publish the class and share its code or QR code.",
        links: [{ label: "New class", href: "/admin/classes/new" }],
        module: "classes",
        needs: "classes.manage",
        keywords: "teach create classroom roster",
      },
      {
        id: "grade",
        question: "How do I grade work?",
        guide: "leaders/assignments#grade-work",
        answer: "Open the assignment and pick a student. **Save** keeps your score and feedback private; **Return to student** shares them. If the student turns in a newer version meanwhile, you're asked to read it first.",
        links: [{ label: "My classes", href: "/admin/classes" }],
        module: "classes",
        needs: "classes.manage",
        keywords: "gradebook score feedback return",
      },
      {
        id: "announce",
        question: "How do I post an announcement?",
        guide: "leaders/announcements#publish",
        answer: `Write it under **Announcements**, choose who should see it, then **Publish now** or **Schedule** it. Ask people to confirm they've read it when it matters. Only ${advisor} can publish to the public news page.`,
        links: [{ label: "New announcement", href: "/admin/announcements/new" }],
        module: "announcements",
        needs: "announcements.publish",
        keywords: "news notice publish schedule pin",
      },
      {
        id: "plan-event",
        question: "How do I plan an event?",
        guide: "leaders/events#plan-event",
        answer: `Create it under **Events**: time, place, spots, and helper roles. Publish it to open sign-ups. On the day, open check-in and show the code. Afterwards, add a recap. Only ${advisor} can make an event public.`,
        links: [{ label: "New event", href: "/admin/events/new" }],
        module: "events",
        needs: "events.manage",
        keywords: "organize activity workshop attendance recap",
      },
      {
        id: "moderate",
        question: "How do I approve posts?",
        guide: "leaders/moderation#approve",
        answer: `Open **Moderation**, read the whole post, then choose **Approve**, **Hide**, or **Don't approve**. You can't decide about your own posts; ${advisor} does.`,
        links: [{ label: "Moderation", href: "/admin/moderation" }, { label: "Reports", href: "/admin/reports" }],
        needs: "content.moderate",
        keywords: "review queue pending report",
      },
    ],
  },
  {
    id: "advisor",
    title: "For the advisor",
    emoji: "key",
    tone: "ink",
    needs: "users.manage",
    topics: [
      {
        id: "invite",
        question: "How do I add a new member?",
        guide: "advisor/people#invite",
        answer: "Create an invite and share the link or the printed QR card. Choose the role when you create it. The student picks a username and password.",
        links: [{ label: "Create an invite", href: "/admin/invites#create" }],
        keywords: "code sign up account student guest",
      },
      {
        id: "consent",
        question: "How do I confirm parent permission or reset a password?",
        guide: "advisor/people#permission",
        answer: "Find the member under **Members** and open their menu. A reset gives you a temporary password to hand over in person.",
        links: [{ label: "Members", href: "/admin/users" }],
        keywords: "consent under 13 reset temporary role pause delete",
      },
      {
        id: "insights",
        question: "How do I see how the club is doing?",
        guide: "advisor/oversight#insights",
        answer: "**Insights** shows participation, attendance, learning, and classes over time, without naming students. The member report (CSV) has totals per member for school records.",
        links: [{ label: "Insights", href: "/admin/insights" }],
        module: "insights",
        needs: "insights.view",
        keywords: "statistics report analytics export csv",
      },
      {
        id: "banner",
        question: "How do I show a message on every page?",
        guide: "advisor/website#banner",
        answer: "Open a published announcement and choose **Show as site banner**, or write a short one in **Settings**. Take it down when it's no longer needed.",
        links: [{ label: "Announcements", href: "/admin/announcements" }, { label: "Settings", href: "/admin/settings#announcement" }],
        keywords: "banner notice urgent closure",
      },
    ],
  },
];

const allowed = (viewer: Viewer, item: { needs?: Permission; module?: ModuleId }) =>
  (!item.needs || can(viewer, item.needs)) && (!item.module || isModuleLive(item.module));

/** The groups and topics that fit this viewer (role, permissions, live modules). */
export function helpFor(viewer: Viewer): HelpGroup[] {
  return HELP.filter((group) => allowed(viewer, group))
    .map((group) => ({ ...group, topics: group.topics.filter((topic) => allowed(viewer, topic)) }))
    .filter((group) => group.topics.length > 0);
}

export const helpHref = (topicId: string) => `/hub/help?topic=${encodeURIComponent(topicId)}`;

/** A `?topic=` value that names a topic in these groups, or null. */
export function parseTopic(raw: string | string[] | undefined, groups: readonly HelpGroup[]): string | null {
  const id = Array.isArray(raw) ? raw[0] : raw;
  return groups.some((group) => group.topics.some((topic) => topic.id === id)) ? (id as string) : null;
}

/** Does a topic contain every word? (Question, answer and extra keywords.) */
export function topicMatches(topic: HelpTopic, terms: readonly string[]): boolean {
  const words = wordsOf(`${topic.question} ${plainText(topic.answer)} ${topic.keywords ?? ""}`);
  return terms.every((term) => words.some(wordFinder(term)));
}

/** Matching topics, best first: words in the question count more than words in the answer. */
export function searchHelp(viewer: Viewer, query: SearchQuery): { topic: HelpTopic; group: HelpGroup }[] {
  const terms = meaningfulWords(query.phrase);
  const inQuestion = (topic: HelpTopic) => terms.filter((term) => wordsOf(topic.question).some(wordFinder(term))).length;
  return helpFor(viewer)
    .flatMap((group) => group.topics.map((topic) => ({ topic, group })))
    .filter(({ topic }) => topicMatches(topic, terms))
    .sort((a, b) => inQuestion(b.topic) - inQuestion(a.topic));
}
