import banner from "../../images/advisor-website-banner.webp";
import courses from "../../images/advisor-website-courses.webp";
import event from "../../images/advisor-website-event.webp";
import type { GuideSection } from "../../types";

export const website: GuideSection = {
  id: "website",
  title: "The public website",
  emoji: "globe",
  tone: "sky",
  summary: "Decide which courses, news, and events everyone can see.",
  tasks: [
    {
      id: "courses",
      title: "Choose the courses visitors can see",
      intro: "Courses on the public website show parents and future members what the club teaches. Only you decide which ones are there.",
      steps: [
        "In the **Admin console**, choose **Courses**, and open a course.",
        "Choose **Preview course** and read the first lesson. Visitors will be able to read all of it.",
        "Go back to the course, and find **Show on the public website** under **Publication**. On a phone, it's at the end of the page.",
        "Turn the switch on.",
      ],
      picture: { image: courses, alt: "The switch Show on the public website, turned on, with the label Public." },
      result: "You see **The course is now on the public website.** Visitors find it under **Courses**.",
      notes: [
        "Visitors can read what the course is about, the list of its lessons, and the first lesson. Everything else is for members.",
        "The six courses that came with the site are public from the start. Turn the switch off to take a course off the website. Members can still use it.",
        "Leaders can't change what visitors read, but they can take a course or a lesson down when something is wrong. They write new lessons as drafts, and you publish them.",
        "A course that's still a draft doesn't show up until it's published.",
      ],
      links: [{ label: "Courses in the console", href: "/admin/courses" }, { label: "Public course list", href: "/courses" }],
      keywords: "public listed outline preview hide show lesson",
    },
    {
      id: "news",
      title: "Publish news for everyone",
      intro: "Public news speaks for the whole club: parents, teachers, and neighbors can read it. That's why only you can publish it.",
      steps: [
        "In the **Admin console**, choose **Announcements**, then **New announcement**.",
        "Type a **Title** and the **Announcement**: what happens, when, where, and what people should do.",
        "Under **Who can see it**, choose **Public**.",
        "Choose **Publish now** at the bottom.",
        "Read the summary of what will happen, and choose **Publish now** again.",
      ],
      result: "It's on the **News** page and the home page of the website, signed with the name of the club. Everyone with an account gets a notification.",
      notes: [
        "Use only first names for students, and no phone numbers or private email addresses.",
        "Did a leader write the text? Open it under **Drafts**, choose **Edit draft**, and go on with step 3.",
        "To remove it, open it and choose **Take it down**, then **Take it down** again. People may have copied it by then.",
        "You can also [plan it for later](/guide/leaders/announcements#schedule), or [ask readers to confirm](/guide/leaders/announcements#ask-confirm) that they've read it.",
      ],
      links: [{ label: "Announcements in the console", href: "/admin/announcements" }, { label: "Public news", href: "/news" }],
      keywords: "press release website post parents families",
    },
    {
      id: "event",
      title: "Make an event public",
      intro: "Families and neighbors can read about a public event. Only members can sign up for it.",
      steps: [
        "In the **Admin console**, choose **Events**, and open the event. If nobody has published it yet, it's under **Drafts**.",
        "Scroll down to **Who can see it**, and choose **Public**.",
        "May visitors know the place? Then tick **Show the place on the public page**.",
        "Choose **Save changes** at the bottom. In a draft, choose **Save draft** instead, then **Publish**, and **Publish event**.",
      ],
      picture: { image: event, alt: "The part Who can see it of an event, with Public chosen and the place shown on the public page." },
      result: "The event is on the **Events** page of the website. Choose **Public page** at the top to see it as a visitor does.",
      notes: [
        "Everyone on the internet can read the texts of the event. Leave out names, phone numbers, and links to online rooms.",
        "Visitors never see who signed up, only how many spots are left.",
      ],
      links: [{ label: "Events in the console", href: "/admin/events" }, { label: "Public events", href: "/events" }],
      keywords: "open families place location visitors",
    },
    {
      id: "banner",
      title: "Show a message on every page",
      intro: "The banner is one line at the top of every page for members. Use it when something changes at short notice, such as a cancelled meeting.",
      steps: [
        "In the **Admin console**, choose **Settings**. **Site banner** is at the top.",
        "Type your **Message**. One or two sentences are enough.",
        "Choose a **Style**: **News**, **Celebration**, or **Important**.",
        "Check the **Preview**, and choose **Show banner**.",
      ],
      picture: { image: banner, alt: "The form for the site banner, with a message about a cancelled meeting, the style Important, and a preview." },
      result: "Everyone who is signed in sees it at the top of every page in the members' area. Open **My Hub** to have a look.",
      notes: [
        "It stays until you take it down: choose **Take it down**, and **Take it down** again. To change it, type the new text and choose **Update banner**.",
        "Visitors don't see it, and nobody gets a notification. For news that people have to read, [post an announcement](/guide/leaders/announcements#publish).",
        "To link the banner to an announcement, open the announcement and choose **Show as site banner**.",
      ],
      links: [{ label: "Settings", href: "/admin/settings" }],
      keywords: "alert notice canceled cancelled urgent site-wide",
    },
    {
      id: "private",
      title: "Know what visitors can and can't see",
      intro: "Everyone on the internet can see:\n\n- the pages about the club, the schedule, and this guide\n- the courses, news, and events that are public\n- published blog posts, with the display name of the writer\n\nVisitors never see:\n\n- a list of the members, their profiles, or their badges\n- the forum, Q&A, event ideas, and shared resources\n- classes, assignments, scores, and attendance\n- volunteer hours, sign-ups, reports, and feedback",
      notes: [
        "Members see each other's display name, username, picture, role, school grade, and badges. They never see each other's class work, scores, volunteer hours, or feedback about the website. The only exception is the podium after a live quiz, for members who agreed to be on it.",
        "A certificate has a code. Whoever has the code can check the course and the date, but not the name.",
        "The site never asks students for an email address, a phone number, or a photo.",
        "Parents can read all of this in the [privacy notice](/privacy), and in [the part for families](/guide/visitors/families#protection).",
      ],
      links: [{ label: "Privacy notice", href: "/privacy" }],
      keywords: "private data safety protect names public hidden",
    },
  ],
};
