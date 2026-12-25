import hub from "../../images/advisor-first-day-hub.webp";
import settings from "../../images/advisor-first-day-settings.webp";
import visitor from "../../images/advisor-first-day-visitor.webp";
import type { GuideSection } from "../../types";

export const firstDay: GuideSection = {
  id: "first-day",
  title: "Your first day",
  emoji: "key",
  tone: "coral",
  summary: "Sign in safely, check the settings, and bring in your first leaders.",
  tasks: [
    {
      id: "sign-in",
      title: "Sign in for the first time",
      intro: "You get a username and a first password from the person who set up the website. Go through this page from top to bottom. You can stop after any part and go on later.",
      steps: [
        "Open the website and choose **Member sign in** at the top right. On a phone, it's in the menu, which is at the top right, too.",
        "Type your **Username** and your **Password**, and choose **Sign in**.",
        "You're in **My Hub**, where every member starts. For your own tools, choose **Admin console** in the menu. You may have to scroll the menu down.",
      ],
      picture: { image: hub, alt: "My Hub right after signing in, with the link Admin console at the bottom of the menu on the left." },
      result: "The admin console greets you and shows **Needs your attention**.",
      notes: [
        "This device keeps you signed in, as long as you visit at least once a month. On a shared computer, choose your picture at the top right and then **Sign out** when you're done.",
        "On a phone or a small screen, once you've signed in, the menu is behind the button at the top left.",
        "Would you like it to say your name? Choose your picture at the top right, then **Settings**. Change your **Display name**, and choose **Save profile** further down.",
        "After 10 wrong passwords in a row, you have to wait up to 10 minutes.",
      ],
      links: [{ label: "Sign in", href: "/login" }, { label: "Admin console", href: "/admin" }],
      keywords: "login log in start username",
    },
    {
      id: "password",
      title: "Change your password",
      intro: "Do this before anything else. Someone else knows the first password.",
      steps: [
        "Choose your picture at the top right, then **Settings**.",
        "Under **Password**, choose **Change password**.",
        "Type your **Current password** and your **New password**, and then **Type it again**.",
        "Choose **Save new password**.",
      ],
      result: "**My Hub** opens and says that your password was updated. You're signed out on all your other devices.",
      notes: [
        "It needs at least 8 characters. A short sentence is safer than a single word, and easier to remember.",
        "Nobody can look up your password, and there's no email to reset it. Write it down and keep it somewhere safe, and [add a second adult](/guide/advisor/first-day#second-adult) who can help.",
        "Never share it with a student, not even with your leaders. They have their own accounts.",
      ],
      links: [{ label: "Change password", href: "/change-password" }],
      keywords: "security new password account",
    },
    {
      id: "settings",
      title: "Check the club settings",
      intro: "Three switches decide how the club works. The way they start is right for a new club, so this is only a look.",
      steps: [
        "Open the **Admin console** and choose **Settings**, near the end of the menu.",
        "Scroll down to **Club switches**. **Sign-ups with invite codes** should say **Open**.",
        "**Pre-moderation** should say **On — posts wait for approval**. Keep it that way while everyone is new.",
        "**Leaderboards** can stay on. They only ever show members who agreed to it.",
      ],
      picture: { image: settings, alt: "The three club switches: sign-ups with invite codes, pre-moderation, and leaderboards, all turned on." },
      notes: ["A switch works at once, for everyone. [Club settings](/guide/advisor/settings) explains when to use each one."],
      links: [{ label: "Settings", href: "/admin/settings" }],
      keywords: "switches options setup configure",
    },
    {
      id: "leaders",
      title: "Invite your student leaders",
      intro: "Leaders can teach classes, post announcements, plan events, run meetings, and approve posts. With two or three of them, you don't have to do it all yourself.",
      steps: [
        "In the admin console, choose **Invites**.",
        "Under **Who is it for?**, choose **Student Leader**.",
        "Choose **1** if you invite one person, or type how many leaders share the code. Then choose **Create invite**.",
        "Choose **Print invite card**, then **Print card**, and hand it over. Or choose **Copy link** and paste it into a message.",
      ],
      result: "When a leader has joined, you get a notification under the bell in **My Hub**. Then show them [the guide for student leaders](/guide/leaders).",
      notes: [
        "Is the student a member already? [Change their role](/guide/advisor/people#role) instead.",
        "Some things stay with you: invites, permission, passwords, feedback, volunteer hours, the settings, and which courses, news, and events are public. Leaders publish blog posts themselves, except their own.",
        "A leader's code gives a lot of rights, so don't post it where everyone can see it.",
      ],
      links: [{ label: "Invites", href: "/admin/invites" }],
      keywords: "officer helper team code",
    },
    {
      id: "visitor",
      title: "Look at the website as a visitor",
      intro: "Parents and future members only see the public pages. Have a look before you tell anyone the address.",
      steps: [
        "Open a private window in your browser and go to the website. In a private window, you aren't signed in.",
        "Go through **Courses**, **Events**, **Schedule**, and **News** at the top. On a phone, they're in the menu.",
        "Choose **Guide**, and open the part **Visitors and families**. That's a good page to send to parents.",
      ],
      picture: { image: visitor, alt: "The home page of the website as visitors see it, with the menu at the top." },
      notes: ["Is something public that shouldn't be? [The public website](/guide/advisor/website) shows how to change that."],
      links: [{ label: "Home page", href: "/" }, { label: "Guide for visitors and families", href: "/guide/visitors" }],
      keywords: "public parents families outside preview incognito",
    },
    {
      id: "second-adult",
      title: "Add a second adult",
      intro: "If you forget your password, only another advisor can give you a new one. So add an adult you trust in the first weeks, such as a colleague.",
      steps: [
        "In **Invites**, choose **Guest (parent or speaker)**, then **Create invite**, and give the code to your colleague.",
        "When your colleague has joined, choose **Members** and find the name.",
        "Choose **Change role…** in the menu with the three dots.",
        "Choose **Advisor / Admin**, then **Save role**.",
      ],
      result: "You both have the same tools now, and can give each other a new password.",
      notes: ["An advisor can open almost everything, such as reports, feedback, and class work. Some things stay private, such as drafts in the Writing Lab, notes in courses, and scores in practice quizzes. Never give this role to a student."],
      links: [{ label: "Invites", href: "/admin/invites" }, { label: "Members", href: "/admin/users" }],
      keywords: "backup admin colleague co-advisor locked out",
    },
  ],
};
