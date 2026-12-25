import { CLUB } from "@/config/club";
import type { GuideChapter } from "../types";
import { advisor } from "./advisor";
import { leaders } from "./leaders";
import { students } from "./students";
import { visitors } from "./visitors";

/**
 * The user guide on the website (/guide), one chapter per kind of reader. Texts use the exact words on the screen in bold;
 * `__tests__/content.test.ts` checks that those words still exist, that links work, and that every picture is used.
 */
export const CHAPTERS: GuideChapter[] = [
  {
    id: "visitors",
    title: "Visitors and families",
    audience: "Anyone, with or without an account",
    emoji: "waving-hand",
    tone: "sky",
    summary: "See what the club offers, join it, and find out how students are kept safe.",
    start: [
      { title: "Look around", text: "Try a first lesson, and see what's coming up.", topic: "look-around#try-lesson" },
      { title: "Get an invite code", text: `${CLUB.advisor.name} hands them out at school.`, topic: "join#invite" },
      { title: "Create an account", text: "It takes about two minutes and no email address.", topic: "join#create-account" },
    ],
    sections: visitors,
  },
  {
    id: "students",
    title: "Students",
    audience: "Members and alumni",
    emoji: "graduation-cap",
    tone: "teal",
    summary: "Attend classes, learn, write, speak, and take part in the club.",
    before: "The steps start in [My Hub](/hub), the page you see after you [sign in](/guide/visitors/join#sign-in). Its menu is on the left; on a phone or a small screen, it's behind the button at the top left. Scroll down in it to see everything. On a phone, some rows of buttons are longer than the screen: swipe them to the left.",
    start: [
      { title: "Set up your profile", text: "Pick a display name and an avatar.", topic: "first-steps#profile" },
      { title: "Open My Hub", text: "It shows what's next for you.", topic: "hub#my-hub" },
      { title: "Join a class", text: "With the code from your teacher.", topic: "classes#join-class" },
      { title: "Try a course", text: "Short lessons, whenever you like.", topic: "courses#take-course" },
    ],
    sections: students,
  },
  {
    id: "leaders",
    title: "Student leaders",
    audience: "Everything in the student guide, plus the tools to run things",
    emoji: "megaphone",
    tone: "coral",
    summary: "Teach classes, post announcements, plan events, and look after the community.",
    before: "Most steps start in the **Admin console**. Choose it at the bottom of the menu in [My Hub](/hub). On a phone or a small screen, the menu is behind the button at the top left.",
    start: [
      { title: "Open the admin console", text: "Your tools and to-dos are there.", topic: "console#find-tools" },
      { title: "Post an announcement", text: "Reach every member in a minute.", topic: "announcements#publish" },
      { title: "Start a class", text: "Plan sessions, then share the code.", topic: "classes#create-class" },
      { title: "Approve posts", text: "Your classmates' posts wait for you.", topic: "moderation#approve" },
    ],
    sections: leaders,
  },
  {
    id: "advisor",
    title: "The advisor",
    audience: "The adult who runs the club site",
    emoji: "key",
    tone: "grape",
    summary: "Bring people in, decide what is public, and keep the club safe.",
    before: "Most steps start in the **Admin console**. Choose it at the bottom of the menu in [My Hub](/hub). On a phone or a small screen, the menu is behind the button at the top left.",
    start: [
      { title: "Change your password", text: "Do this first, before anything else.", topic: "first-day#password" },
      { title: "Invite your leaders", text: "They can help you from day one.", topic: "first-day#leaders" },
      { title: "Confirm permission", text: "Before that, members under 13 can't post.", topic: "people#permission" },
      { title: "Follow the checklists", text: "Start of term, every week, end of year.", topic: "club-year#start-of-term" },
    ],
    sections: advisor,
  },
];
