import type { GuideSection } from "../../types";

export const clubYear: GuideSection = {
  id: "club-year",
  title: "Through the club year",
  emoji: "spiral-notepad",
  tone: "leaf",
  summary: "Checklists for the start of term, every week, and the end of the year.",
  tasks: [
    {
      id: "start-of-term",
      title: "Get ready for a new term",
      intro: "Go through this list before the first meeting. Most of it is something only you can do. To have the lists on paper, open [the guide for the advisor](/guide/advisor), choose **Print this guide**, then **Print or save as PDF**, and print only the last two pages.",
      checklist: [
        "Look at **Schedule** on the website. Does a meeting fall on a holiday? [Cancel it](/guide/leaders/meetings#cancel-meeting), and the website shows it right away.",
        "Decide who leads the club this term. [Change the role](/guide/advisor/people#role) of members who start or stop, or [invite new leaders](/guide/advisor/first-day#leaders).",
        "Did you pause sign-ups for the break? [Reopen them](/guide/advisor/settings#sign-ups).",
        "[Create invites](/guide/advisor/people#invite) for new members and print the cards. Stop old codes that nobody needs.",
        "Get permission in writing from the parents of students under 13, and [confirm it](/guide/advisor/people#permission).",
        "At the start of a school year, [give every student the next grade](/guide/advisor/people#details).",
        "[Choose the courses](/guide/advisor/website#courses) for the public website, and [look at it as a visitor](/guide/advisor/first-day#visitor).",
        "[Publish news](/guide/advisor/website#news) with the date of the first meeting, so that families see it, too.",
      ],
      notes: [
        "After a long break, everyone has to sign in again. Some will have forgotten their password: [give them a new one](/guide/advisor/people#password).",
        "Is the weekly meeting on another day this term? Tell the person who looks after the website. You can't change that in the console.",
      ],
      links: [{ label: "Admin console", href: "/admin" }, { label: "Schedule", href: "/schedule" }],
      keywords: "beginning september january semester prepare setup checklist",
    },
    {
      id: "every-week",
      title: "Go through the week",
      intro: "Pick a fixed time, for example the day before the meeting. Your leaders do the rest.",
      checklist: [
        "Open the overview, and [see what needs you](/guide/advisor/oversight#overview). Begin with [reports](/guide/leaders/moderation#report).",
        "[Confirm permission](/guide/advisor/people#permission) for new members under 13. They can't post before that.",
        "[Answer feedback](/guide/advisor/oversight#feedback) from members.",
        "[Approve volunteer hours](/guide/advisor/oversight#hours).",
        "Ask your leaders if [the next meeting](/guide/leaders/meetings#prepare) is ready, and if posts are waiting for too long.",
        "Is there a [banner](/guide/advisor/website#banner) on every page? Take it down when it's out of date.",
      ],
      notes: [
        "Once a month, [look at the numbers](/guide/advisor/oversight#insights): who takes part, and what they learn.",
        "Once a month, ask a leader to [check the links in the library](/guide/leaders/library#links).",
      ],
      links: [{ label: "Overview", href: "/admin" }],
      keywords: "weekly monthly routine regular checklist",
    },
    {
      id: "end-of-year",
      title: "Close the school year",
      intro: "Go from top to bottom. The order matters, because some things are gone for good when an account is deleted.",
      checklist: [
        "Ask your leaders to [return the last assignments](/guide/leaders/assignments#grade-work), and then to [archive their classes](/guide/leaders/classes#end-class). Students can still read everything.",
        "[Approve the last volunteer hours](/guide/advisor/oversight#hours).",
        "Ask everyone who leaves to save [their certificates](/guide/students/courses#certificate) and to print [their volunteer hours](/guide/students/volunteering#print-record).",
        "[Download the member report](/guide/advisor/oversight#insights) for your records.",
        "[Post an announcement](/guide/leaders/announcements#publish): thank everyone, and say when the club starts again.",
        "[Change the role](/guide/advisor/people#role) of students who graduate to **Alumni**, and [their grade](/guide/advisor/people#details) to **Adult / alumni (no grade)**. They keep their account and everything in it.",
        "[Delete an account](/guide/advisor/people#delete) when a student or a family asks for it.",
        "[Pause sign-ups](/guide/advisor/settings#sign-ups) until the next school year.",
      ],
      notes: [
        "Members who come back after the summer don't need a new account.",
        "A leader who isn't one anymore needs [another role](/guide/advisor/people#role), too. Otherwise they can still read reports and approve posts.",
      ],
      links: [{ label: "Members", href: "/admin/users" }],
      keywords: "june summer finish graduate alumni certificates archive delete checklist",
    },
  ],
};
