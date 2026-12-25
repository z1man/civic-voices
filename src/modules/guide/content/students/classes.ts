import { CLUB } from "@/config/club";
import find from "../../images/students-classes-find.webp";
import join from "../../images/students-classes-join.webp";
import returned from "../../images/students-classes-returned.webp";
import session from "../../images/students-classes-session.webp";
import work from "../../images/students-classes-work.webp";
import type { GuideSection } from "../../types";

export const classes: GuideSection = {
  id: "classes",
  title: "Classes",
  emoji: "school",
  tone: "grape",
  summary: "Join a class, attend live sessions, and turn in your work.",
  under13: "turn in work",
  tasks: [
    {
      id: "find-class",
      title: "Find your classes and what's due",
      steps: [
        "Choose **Classes** in the menu.",
        "Under **Your classes**, open a class to see its sessions, materials, and people.",
        "Under **To do**, open an assignment to work on it. Missing work comes first, then what's due next.",
        "Under **Returned to you**, open work that came back to read your score and feedback.",
      ],
      picture: { image: find, alt: "The Classes page: the menu on the left, your classes in the middle, and what's to do and returned on the right." },
      notes: ["Class sessions and due dates are also on **My Hub** and in your **Calendar**."],
      links: [{ label: "Classes", href: "/classes" }],
      keywords: "homework due missing",
    },
    {
      id: "join-class",
      title: "Join a class",
      intro: "Your teacher gives you a class code with six letters and numbers, or a QR code to scan with your phone.",
      steps: [
        "Choose **Classes** in the menu.",
        "Type the code under **Class code** and choose **Continue**. A QR code does this for you.",
        "Check the title, the teacher, and the times. Is it the right class?",
        "Choose **Join this class**.",
      ],
      picture: { image: join, alt: "A class found by its code, with its teacher and schedule, and the button Join this class." },
      result: "The class opens. Its sessions and due dates now show up on My Hub and in your calendar.",
      notes: [
        "Classes under **Open classes** need no code: open one and choose **Join this class**.",
        "Does the code not work? Check it with your teacher. After 10 wrong codes you have to wait for up to 10 minutes.",
        "To leave a class, open it and choose **Leave class** at the bottom of its **Overview**.",
      ],
      links: [{ label: "Classes", href: "/classes" }],
      keywords: "enroll sign up code qr leave",
    },
    {
      id: "attend-session",
      title: "Attend a live session",
      steps: [
        "Choose **Classes** in the menu, open your class, and choose **Sessions**.",
        "Open the session. **The plan** tells you what will happen and what to prepare.",
        "Is it online? Choose **Join class**. Your teacher's meeting room opens in a new tab. The button works from 15 minutes before the start.",
        "Is it in person? The page shows the place.",
      ],
      picture: { image: session, alt: "A session that starts soon, with its plan and the button Join class." },
      notes: [
        "**Join class** doesn't mark you present. Your teacher takes attendance, and the session's page shows it.",
        "Were you away? Read the **Recap** on the session's page, if your teacher wrote one.",
      ],
      links: [{ label: "Classes", href: "/classes" }, { label: "Calendar", href: "/hub/calendar" }],
      keywords: "online meeting video zoom teams join attendance",
    },
    {
      id: "turn-in",
      title: "Write your work and turn it in",
      steps: [
        "Choose **Classes** in the menu, and open the assignment under **To do**.",
        "Read the instructions. **Details** says when it's due, and whether you can revise it later.",
        "Write under **Your work**. There is no save button: it saves by itself and shows **Saved at** with the time.",
        "Is your work somewhere else, such as an online document? Paste its address into **Link to your work**.",
        "Choose **Turn in**, then choose **Turn in** again to confirm.",
      ],
      picture: { image: work, alt: "An assignment with the text box Your work, the saved time next to it, the link field, and the button Turn in." },
      result: "You see **Turned in!**, and your teacher gets a notification.",
      notes: [
        `Only you, your teachers, and ${CLUB.advisor.name} can read what you turn in. Classmates never see it, or your score.`,
        "The due minute still counts as on time. After that, the last button says **Turn in late**, if the assignment accepts late work, and your work is marked late.",
        "Did the connection drop? Keep writing. Your text stays on your device and is saved when you're back online.",
      ],
      links: [{ label: "Classes", href: "/classes" }],
      keywords: "homework submit hand in assignment save",
    },
    {
      id: "take-back",
      title: "Fix something after turning it in",
      intro: "You can take your work back until your teacher returns it. Is the due date close? Look at **Details** first. If late work isn't accepted, you have to turn it in again in time.",
      steps: [
        "Choose **Classes** in the menu, open your class, and open the assignment under **Assignments**.",
        "Choose **Take it back**, then choose **Take it back** again to confirm.",
        "Change your text, choose **Turn in**, then choose **Turn in** again to confirm.",
      ],
      result: "You see **Your revision is turned in**. Your teacher only reads the newest version.",
      notes: [
        "After the due date, turning it in again marks it late, if late work is accepted.",
        "If it isn't, **Take it back** disappears at the due date. Did you take your work back before that and forget to turn it in again? Then it counts as missing.",
      ],
      links: [{ label: "Classes", href: "/classes" }],
      keywords: "undo resubmit mistake edit",
    },
    {
      id: "read-feedback",
      title: "Read your feedback and improve your work",
      steps: [
        "Choose **Classes** in the menu, and open the work under **Returned to you**. You also get a notification when it's returned.",
        "Your score is at the top, with your teacher's feedback below it.",
        "Do you want to improve it? Choose **Revise and turn in again**, and change your text under **Your revision**.",
        "Choose **Turn in again**, then choose **Turn in** to confirm.",
      ],
      picture: { image: returned, alt: "Returned work with its score, the teacher's feedback, and the button Revise and turn in again." },
      notes: [
        "**Returned to you** shows your newest three for two weeks. Older work is in your class, under **Assignments**.",
        "**Not now** closes the editor as long as you haven't changed anything. After that, your teacher can't read your work until you turn it in again.",
        "Your score stays while you write. Once you've turned in the new version, the score and the feedback are hidden until your teacher returns it.",
        "Some assignments take one version only. **Details** says so.",
        "**Grades** in your class shows your average and all your scores.",
      ],
      links: [{ label: "Classes", href: "/classes" }],
      keywords: "grade score revise returned",
    },
  ],
};
