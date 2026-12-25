import { CLUB } from "@/config/club";
import find from "../../images/students-volunteering-find.webp";
import log from "../../images/students-volunteering-log.webp";
import record from "../../images/students-volunteering-record.webp";
import type { GuideSection } from "../../types";

export const volunteering: GuideSection = {
  id: "volunteering",
  title: "Volunteering",
  emoji: "handshake",
  tone: "leaf",
  summary: "Find places to help, log your hours, and print your record.",
  tasks: [
    {
      id: "find-place",
      title: "Find a place to help",
      steps: [
        "Choose **Volunteer** in the menu.",
        "Choose a topic, such as **Environment**, and your age next to **Your age**.",
        "Open a card. **At a glance** shows where it is, and under **Who can join** how old you have to be.",
        "Talk with a parent or guardian. Then choose the button at the top that starts with **Visit** to sign up on the organization's own website.",
      ],
      picture: { image: find, alt: "The page Volunteer with the topics, the ages with 13 chosen, and cards of places to help." },
      notes: [
        "Some places only take you with an adult. The card says so when you choose your age.",
        "Under **Ages not posted — check first** are places that don't say how old you have to be. Ask them before you go.",
        "The club doesn't run these places. Dates and rules can change, so read their website.",
      ],
      links: [{ label: "Volunteer", href: "/volunteer" }],
      keywords: "service opportunity community organization age sign up",
    },
    {
      id: "log-hours",
      title: "Log your hours",
      intro: `Write down how long you helped, so that ${CLUB.advisor.name} can approve it.`,
      steps: [
        "Choose **Volunteer** in the menu, then **Log hours**.",
        "Under **Where did you serve?**, choose the place. Isn't it on the list? Choose **Somewhere else (type the organization)**, and type its name under **Organization**.",
        "Under **What did you do?**, describe your work in one sentence.",
        "Choose the **Date**, and type the **Hours**. For an hour and a half, type 1.5.",
        "Choose **Log hours**.",
      ],
      picture: { image: log, alt: "The form to log hours, with the place, what you did, the date, the hours, and the button Log hours." },
      result: "Your entry is under **Your entries**, with the label **Waiting for review**.",
      notes: [
        "Make one entry for each day. You can go back up to a year. Hours go in quarters, such as 1.25, up to 12 for one entry.",
        "**Reflection** is for what you learned or noticed. You can leave it empty.",
        `Only you and ${CLUB.advisor.name} can see your entries.`,
        "Is something wrong? Choose **Edit** or **Delete** under the entry, as long as it's waiting.",
      ],
      links: [{ label: "My hours", href: "/volunteer/hours" }],
      keywords: "service hours enter add record time",
    },
    {
      id: "see-approved",
      title: "See which hours are approved",
      steps: [
        "Choose **Volunteer** in the menu, then **My hours**.",
        "The boxes at the top show your **Approved hours**, the hours **Waiting for review**, and your **Next badge**.",
        `Under **Your entries**, choose **Approved** or **Not approved** to see only those, with the notes from ${CLUB.advisor.name}.`,
      ],
      result: `You also get a notification when ${CLUB.advisor.name} has looked at an entry.`,
      notes: [
        "Wasn't an entry approved? Read the note below it, and log your hours again as a new entry.",
        "Each approved hour gives you 10 XP. There are badges for 5 hours and for 20 hours.",
      ],
      links: [{ label: "My hours", href: "/volunteer/hours" }],
      keywords: "status pending rejected review badge xp total",
    },
    {
      id: "print-record",
      title: "Print your service record",
      intro: "The service record lists all your approved hours, ready to print. You can use it for school or an application.",
      steps: [
        "Choose **Volunteer** in the menu, then **My hours**, then **Service record**.",
        "Choose **All approved service** or one school year.",
        "Choose **Print or save as PDF**.",
        `Does your school need a signature? Give the page to ${CLUB.advisor.name}. There's a line for **Club advisor signature** at the bottom.`,
      ],
      picture: { image: record, alt: "The service record with the total hours, a list for each organization, and lines for a signature, and the button Print or save as PDF above it." },
      notes: [
        "Hours that are still waiting aren't on it.",
        "It shows your display name and your grade. If your school needs your full name, write it on the page by hand.",
      ],
      links: [{ label: "Service record", href: "/volunteer/summary" }],
      keywords: "certificate proof pdf signature application school transcript",
    },
  ],
};
