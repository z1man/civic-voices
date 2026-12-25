import { CLUB } from "@/config/club";
import bell from "../../images/students-hub-bell.webp";
import calendar from "../../images/students-hub-calendar.webp";
import confirm from "../../images/students-hub-confirm.webp";
import myHub from "../../images/students-hub-hub.webp";
import type { GuideSection } from "../../types";

export const hub: GuideSection = {
  id: "hub",
  title: "My Hub, calendar, and announcements",
  emoji: "house",
  tone: "coral",
  summary: "See what's next, what's due, and what the club wants you to know.",
  tasks: [
    {
      id: "my-hub",
      title: "See what's next",
      intro: "My Hub is your start page. It shows what's coming up for you, and nobody else can see it.",
      steps: [
        "Choose **My Hub** in the menu.",
        "Look at **Next club meeting**. Under **Will you be there?**, choose **Going**, **Maybe**, or **Can't make it**.",
        "**Your week** lists the next seven days: your classes, due dates, meetings, and events. You can open each of them.",
        "**Announcements** shows up to three that are new or important. If it isn't there, you've read everything. Pinned ones stay.",
        "Scroll down to go on where you stopped: your classes, your next lesson, the **Daily challenge**, and **Your progress**.",
      ],
      picture: { image: myHub, alt: "My Hub with the next club meeting and the answers Going, Maybe, and Can't make it, your week on the right, and announcements below." },
      notes: [
        "Is something going on right now? **Happening now** at the top takes you there.",
        `Other members only see how many people are going to a meeting. Student leaders and ${CLUB.advisor.name} see who.`,
        "You can change your answer until the meeting is over.",
      ],
      links: [{ label: "My Hub", href: "/hub" }],
      keywords: "home dashboard start week today rsvp next meeting",
    },
    {
      id: "calendar",
      title: "Use the calendar",
      intro: "Meetings, events, your classes, and your due dates are all in one place.",
      steps: [
        "Choose **Calendar** in the menu.",
        "Use the arrows to go to another month. **Today** brings you back.",
        "Choose **Classes**, **Meetings**, **Events**, or **Due dates** to see only one kind. **Everything** brings all of them back.",
        "Choose **List** to see the days one below the other, or **Month** for the whole month. Phones always show the list.",
        "Choose an entry to open its page.",
      ],
      picture: { image: calendar, alt: "The calendar for one month, with the arrows and Today, the five kinds to choose from, Month and List, and a club meeting." },
      notes: [
        "The club's meetings and events are the same for everyone. Classes and due dates are only there when they're yours.",
        "The list also tells you where you stand, for example **To do**, **Turned in**, or **Going**.",
        "When something is cancelled, it stays in the calendar with a line through it.",
      ],
      links: [{ label: "Calendar", href: "/hub/calendar" }],
      keywords: "schedule dates month week agenda due deadline",
    },
    {
      id: "own-calendar",
      title: "Add club dates to your own calendar",
      steps: [
        "Choose **Calendar** in the menu and scroll down to **Add club dates to your own calendar**.",
        "Choose **Subscribe**. Your phone or computer opens its calendar app and asks whether to add the calendar.",
        "Does nothing happen? Choose **Copy link**, and add the link in your calendar app as a new calendar.",
      ],
      result: "Meetings and public events show up in your calendar. Later changes and cancellations arrive by themselves, but that can take a day.",
      notes: [
        "In Google Calendar, use a computer: choose the plus sign next to Other calendars, then From URL, and paste the link.",
        "Your classes and due dates aren't in it. They stay on the site, because the link works for everyone who has it.",
      ],
      links: [{ label: "Calendar", href: "/hub/calendar" }],
      keywords: "google apple outlook subscribe ics export sync phone",
    },
    {
      id: "announcements",
      title: "Read an announcement and confirm it",
      steps: [
        "Choose **Announcements** in the menu. The red number tells you how many you haven't read.",
        "Open one. New ones have a red dot, and the most important ones are at the top under **Pinned**.",
        "Read it to the end.",
        "Does it say **Please confirm you've read this**? Choose **I've read this**.",
      ],
      picture: { image: confirm, alt: "An announcement, with the box Please confirm you've read this and the button I've read this below it." },
      result: "The page shows when you confirmed it.",
      notes: [
        `Student leaders and ${CLUB.advisor.name} can see who hasn't confirmed yet. They can't see who has only opened an announcement.`,
        "**Mark all as read** takes away the dots. It doesn't confirm anything.",
      ],
      links: [{ label: "Announcements", href: "/announcements" }],
      keywords: "news notice board reminder deadline acknowledge unread",
    },
    {
      id: "notifications",
      title: "Keep up with notifications",
      intro: "The site never sends email. Replies, grades, badges, and club news wait for you behind the bell.",
      steps: [
        "Choose the bell at the top. The number tells you how many notifications are new.",
        "Choose one to open what it's about. It counts as read then.",
        "Choose the bell again, then **See all**, to look at older ones.",
        "Choose **Mark all as read** when nothing is new to you anymore.",
      ],
      picture: { image: bell, phone: true, alt: "The bell on a phone with three notifications: a reply, an approved post, and a new badge, and See all below them." },
      links: [{ label: "Notifications", href: "/hub/notifications" }],
      keywords: "bell alerts messages unread email",
    },
  ],
};
