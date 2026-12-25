import certificate from "../../images/visitors-look-around-certificate.webp";
import lesson from "../../images/visitors-look-around-lesson.webp";
import menu from "../../images/visitors-look-around-menu.webp";
import schedule from "../../images/visitors-look-around-schedule.webp";
import type { GuideSection } from "../../types";

export const lookAround: GuideSection = {
  id: "look-around",
  title: "Look around without an account",
  emoji: "compass",
  tone: "sky",
  summary: "Courses, events, news, and the club calendar are open to everyone.",
  tasks: [
    {
      id: "try-lesson",
      title: "Try a course lesson",
      intro: "You can read the first lesson of every course on the website, from start to finish.",
      steps: [
        "Choose **Courses** in the menu at the top.",
        "Open a course. Its page tells you what you'll learn, how long it takes, and who it's for.",
        "Choose **Read the first lesson**. On a phone, it's below the list of lessons.",
        "Read the lesson. Under **Try it**, there's an activity, often for two or more people.",
      ],
      picture: { image: lesson, alt: "The page of a course, with Courses in the menu at the top and the button Read the first lesson on the right." },
      result: "At the end of the lesson you see what comes next in the course.",
      notes: ["For the other lessons, the questions after each lesson, and the certificate, you need an account. Parents and guest speakers can ask for a [guest account](/guide/visitors/guest-account)."],
      links: [{ label: "Courses", href: "/courses" }],
      keywords: "sample preview free learn",
    },
    {
      id: "whats-on",
      title: "See what's coming up",
      steps: [
        "Choose **Schedule** in the menu to see when and where the club meets. The next meeting is at the top, and every date of the term is below it.",
        "Choose **Events** to see workshops, talks, and projects. Open one to read what to expect. A note **For families** tells you about things like rides home.",
        "Choose **News** to read announcements from the club and stories written by members.",
      ],
      notes: [
        "Events are for members, and members sign up after they sign in. If you see **Location shared with members**, they find the place there, too.",
        "When an event is cancelled, its page says so.",
      ],
      links: [
        { label: "Meeting schedule", href: "/schedule" },
        { label: "Events", href: "/events" },
        { label: "News", href: "/news" },
      ],
      keywords: "when does the club meet where meetings dates time place workshop announcements blog",
    },
    {
      id: "calendar",
      title: "Add the club meetings to your calendar",
      steps: [
        "Choose **Schedule** in the menu.",
        "Choose **Add to calendar**. Your browser downloads a file with every meeting of the term and all public events.",
        "Open the file. Your calendar app shows the dates and asks whether to add them.",
      ],
      picture: { image: schedule, alt: "The meeting schedule with the button Add to calendar at the top right." },
      notes: [
        "Do you use Google Calendar? It only takes the file on a computer: in its settings, choose Import & export, select the file, and choose Import.",
        "The file doesn't change after you download it. If you want changes and cancellations to arrive by themselves, copy the address of the **Add to calendar** button (right-click it, or touch and hold), and subscribe to that address in your calendar app.",
        "Do you need only one event? Its page has its own **Add to calendar** button.",
      ],
      links: [{ label: "Meeting schedule", href: "/schedule" }],
      keywords: "google apple outlook ics subscribe phone dates",
    },
    {
      id: "certificate",
      title: "Check a certificate",
      intro: "Members get a certificate when they finish a course, and anyone can check that it's real. With a phone, scan the QR code on the certificate. Without one, use the code next to it.",
      steps: [
        "Go to the bottom of the home page and choose **Check a certificate**.",
        "Type the code from the certificate under **Certificate code**. It looks like CV-7KQ2-M9XP.",
        "Choose **Check certificate**.",
        "Compare the course and the date with the certificate in front of you.",
      ],
      picture: { image: certificate, alt: "The answer to a certificate code: Valid certificate, with the course, the date, and the club that issued it." },
      result: "A real certificate shows **Valid certificate**.",
      notes: [
        "The page never shows who earned the certificate.",
        "Do you see **We couldn't find that certificate**? Look for a typo in the code. Capital letters and dashes don't matter.",
      ],
      links: [{ label: "Check a certificate", href: "/certificates" }],
      keywords: "verify real code qr diploma valid",
    },
    {
      id: "phone",
      title: "Use the website on a phone",
      steps: [
        "Choose the button with three lines at the top right. The menu opens.",
        "Choose where you want to go, such as **Events**.",
        "Is the screen too bright? Open the menu again and choose **Dark**. **System** uses the setting of your phone.",
        "Are you a member? Choose **Member sign in** at the bottom of the menu.",
      ],
      picture: { image: menu, phone: true, alt: "The menu on a phone, with the pages of the website, the choice between Light, Dark, and System, and the button Member sign in." },
      notes: [
        "This guide says \"in the menu\" for these pages. On a computer, the menu is the row at the top of the page.",
        "On a computer, the small sun or moon at the top right changes between light and dark.",
      ],
      keywords: "mobile dark mode theme bright menu button",
    },
  ],
};
