import { CLUB } from "@/config/club";
import readers from "../../images/leaders-announcements-readers.webp";
import schedule from "../../images/leaders-announcements-schedule.webp";
import write from "../../images/leaders-announcements-write.webp";
import type { GuideSection } from "../../types";

export const announcements: GuideSection = {
  id: "announcements",
  title: "Announcements",
  emoji: "megaphone",
  tone: "sun",
  summary: "Tell members what they need to know, now or later.",
  tasks: [
    {
      id: "publish",
      title: "Write and publish an announcement",
      steps: [
        "In the admin console, choose **Announcements**, then **New announcement**.",
        "Type a **Title** and the **Announcement**. Start with what people need to know: what, when, and where.",
        `Under **Who can see it**, choose **Members** for everyone who signs in, or **Leaders** for student leaders and ${CLUB.advisor.name} only.`,
        "Look at **When you publish**. It says how many people get a notification. **Preview** shows how your text will look.",
        "Choose **Publish now**, then choose **Publish now** again to confirm.",
      ],
      picture: { image: write, alt: "The form for a new announcement, with the title and the text on the left, the list When you publish on the right, and the button Publish now at the bottom." },
      result: "It's on the **Announcements** page for everyone you chose, and they all get a notification. Most of them also see it on My Hub until they've read it. You don't see your own there.",
      notes: [
        "**Members** really means everyone: members, leaders, alumni, guests, and the advisor.",
        `Not finished? **Save draft** keeps it for student leaders and ${CLUB.advisor.name}. You find it again under **Drafts**.`,
        "The site doesn't send emails. People see the notification the next time they sign in, so publish early.",
        "Leave out phone numbers and email addresses. The site doesn't accept them.",
      ],
      links: [{ label: "Announcements in the console", href: "/admin/announcements" }],
      keywords: "news post message everyone inform tell notify notification audience draft",
    },
    {
      id: "schedule",
      title: "Schedule an announcement for later",
      steps: [
        "In the admin console, choose **Announcements**, then **New announcement**. Write it as usual.",
        "Under **When it's up**, choose **At a set time**. Set the **Publish date** and the **Publish time**.",
        "Choose **Schedule** at the bottom, then choose **Schedule** again to confirm.",
      ],
      picture: { image: schedule, alt: "The part When it's up, with At a set time chosen, a date and a time to publish, and Take it down automatically turned on with an end date." },
      result: "At that time, the announcement goes up by itself, and everyone gets the notification.",
      notes: [
        "Until then it waits under **Scheduled**. Open it to choose **Edit or reschedule**, **Publish now**, or **Move to drafts**.",
        "Is it about a deadline? Turn on **Take it down automatically** and set an **End date**, so nobody reads old news.",
      ],
      links: [{ label: "Announcements in the console", href: "/admin/announcements" }],
      keywords: "plan time date later automatic expire end timer",
    },
    {
      id: "ask-confirm",
      title: "Make sure that everyone has read it",
      steps: [
        "Before you publish, go to **Make it stand out** and turn on **Ask readers to confirm**.",
        "Publish it. Readers find the button **I've read this** below your text.",
        "To see who's missing, choose **Announcements** in the admin console, and open it.",
        "Under **Readers**, you see how many people read it and confirmed it. **Not confirmed yet** lists the names.",
      ],
      picture: { image: readers, alt: "An announcement in the console. The card Readers shows that 2 of 5 people read it, 1 of 5 confirmed it, and the names of the 4 who haven't." },
      notes: [
        `Only student leaders and ${CLUB.advisor.name} see this list. Remind people kindly.`,
        "Save it for things that matter, such as a new rule. If every announcement asks, people stop paying attention.",
        "Is it published already? Open it, choose **Edit**, and turn it on there.",
      ],
      links: [{ label: "Announcements in the console", href: "/admin/announcements" }],
      keywords: "confirm confirmation read receipt who has not read acknowledge remind",
    },
    {
      id: "correct",
      title: "Correct an announcement",
      steps: [
        "In the admin console, choose **Announcements**, and open the one you want to correct.",
        "Choose **Edit**, and change the text.",
        "Has someone confirmed it already, and does your change matter to them? Check **Ask everyone to confirm again**. Without a confirmation, you don't see this box.",
        "Choose **Save changes**.",
      ],
      result: "Everyone sees the new text right away. Nobody gets a second notification.",
      notes: [
        "Does everyone have to know about the change? Publish a new announcement: that sends a notification.",
        "**Pin to the top** keeps an announcement above newer ones, until you choose **Unpin**.",
        `Public news is locked for student leaders. Ask ${CLUB.advisor.name} to change it.`,
      ],
      links: [{ label: "Announcements in the console", href: "/admin/announcements" }],
      keywords: "edit change mistake typo fix update pin",
    },
    {
      id: "take-down",
      title: "Take an announcement down",
      steps: [
        "In the admin console, choose **Announcements**. Open the announcement and choose **Take it down**.",
        "Choose **Take it down** again to confirm.",
      ],
      result: "Readers don't see it anymore. Its notification disappears, too.",
      notes: [
        "You find it again under **Archived**. **Restore** puts it back, without a new notification.",
        `Only ${CLUB.advisor.name} can delete an announcement that was published.`,
      ],
      links: [{ label: "Announcements in the console", href: "/admin/announcements" }],
      keywords: "delete remove hide archive restore withdraw",
    },
  ],
};
