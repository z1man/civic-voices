import { CLUB } from "@/config/club";
import attention from "../../images/leaders-console-attention.webp";
import tools from "../../images/leaders-console-tools.webp";
import type { GuideSection } from "../../types";

export const console: GuideSection = {
  id: "console",
  title: "The admin console",
  emoji: "compass",
  tone: "ink",
  summary: `Where your tools are, what needs your attention, and when to ask ${CLUB.advisor.name}.`,
  tasks: [
    {
      id: "find-tools",
      title: "Find your tools",
      intro: `Everything you run for the club is in the admin console. Only student leaders and ${CLUB.advisor.name} can open it.`,
      steps: [
        "In My Hub, choose **Admin console** at the bottom of the menu. You may have to scroll the menu down first.",
        "Choose a tool in the dark menu, such as **Classes**, **Moderation**, or **Events**.",
        "Do you want to start something new? Choose **Overview**, then a shortcut under **Quick actions**.",
        "Do you need help with a page? Choose **How to use this page** at the bottom. It opens the part of this guide that explains it.",
      ],
      picture: { image: tools, alt: "The first page of the admin console: the dark menu with your tools on the left, Quick actions in the middle, and the link How to use this page at the bottom." },
      notes: [
        "On a phone or a small screen, open the menu with the button at the top left.",
        "Live quizzes aren't in the console. [Host a live quiz](/guide/leaders/live-quiz) shows where to start one.",
      ],
      links: [{ label: "Admin console", href: "/admin" }],
      keywords: "start dashboard overview staff leader menu open",
    },
    {
      id: "needs-attention",
      title: "See what needs your attention",
      steps: [
        "Choose **Admin console** in the menu. The first page is your overview.",
        "Read **Needs your attention**. It only lists things you can do something about.",
        "Choose a line to go to the right page: a class you teach today, work to grade, or posts waiting for approval.",
        "Does the club meet today? Choose **Open check-in** on the dark card to go to the meeting.",
      ],
      picture: { image: attention, alt: "The list Needs your attention with a class today, work to grade, and a post waiting for approval, next to a card for today's meeting with the link Open check-in." },
      result: "A line goes away when its work is done. When nothing is left, you see **You're all caught up.**",
      notes: ["You only see your own classes here. Posts and reports are shared: another leader may have been faster."],
      links: [{ label: "Admin console", href: "/admin" }],
      keywords: "to do list waiting tasks overview today",
    },
    {
      id: "back-and-forth",
      title: "Go back and forth between the console and My Hub",
      steps: [
        "To leave the console, choose **My Hub** at the top right. On a phone, open the menu and choose **Back to My Hub**.",
        "To come back, choose your picture at the top right, then **Admin console**.",
      ],
      notes: [
        "Your notifications are in My Hub. The console has no bell.",
        "**Student view** on a class and **Member view** on a meeting or an event show the page the way others see it. They take you out of the console, too.",
      ],
      keywords: "switch leave return members area notifications bell preview",
    },
    {
      id: "ask-advisor",
      title: `Know what only ${CLUB.advisor.name} can do`,
      intro: `Ask ${CLUB.advisor.name} when you want to:

- put an announcement, an event, or a course on the public website
- invite someone, or change a person's role
- help someone who forgot their password
- confirm a parent's permission for a member under 13
- approve volunteer hours
- change the club's settings, or show a banner on every page`,
      notes: [
        "Do you want something on the public website? Save it for members first, then ask.",
        "Blog posts are different: they're public, and [you publish them](/guide/leaders/blog) after a review.",
        "If you see **This page is for the club advisor**, you followed a link to one of these tools. Choose **Back to the console**.",
      ],
      keywords: "advisor teacher permission public invite password role settings banner not allowed locked",
    },
  ],
};
