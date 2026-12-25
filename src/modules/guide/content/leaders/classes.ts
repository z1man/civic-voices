import { CLUB } from "@/config/club";
import attendance from "../../images/leaders-classes-attendance.webp";
import invite from "../../images/leaders-classes-invite.webp";
import materials from "../../images/leaders-classes-materials.webp";
import sessions from "../../images/leaders-classes-sessions.webp";
import type { GuideSection } from "../../types";

export const classes: GuideSection = {
  id: "classes",
  title: "Teach a class",
  emoji: "school",
  tone: "grape",
  summary: "Create a class, plan its sessions, invite students, and take attendance.",
  tasks: [
    {
      id: "create-class",
      title: "Create a class",
      intro: `A new class starts as a draft. Only you and ${CLUB.advisor.name} can see it, so you can set it up in peace.`,
      steps: [
        "In the admin console, choose **Classes**, then **New class**.",
        "Type a **Title** and a **Short summary**. Everyone who may join can read them, so leave out names and links.",
        "Under **Who can join**, choose how students get in: **Open to every member**, **Join with a code**, or **Added by a teacher**.",
        "Fill in the usual **Schedule**, **Place**, and **Online room**. You can leave them empty for now.",
        "Choose **Create draft class** at the bottom.",
      ],
      result: "Your class opens. **Get the class ready** lists what to add next.",
      notes: [
        "Do you want to build on one of the club's courses? Pick it under **Follow a course**, and its lessons become the first materials of your class.",
        "For **Online room**, paste a link from a meeting tool that the school has approved.",
        "You can change everything except the course later, under **Settings** in your class. Nobody gets a notification about it. To add a course later, choose **Materials**, then **Add material**.",
      ],
      links: [{ label: "New class", href: "/admin/classes/new" }],
      keywords: "start new course teacher draft set up",
    },
    {
      id: "add-sessions",
      title: "Plan the sessions",
      intro: "A session is one lesson with a date and a time.",
      steps: [
        "Open your class. If you haven't published it yet, it's in **Classes** under **Draft**. Choose **Sessions**, then **Add sessions**.",
        "Type a **Title**, and set the date, the start, and the end.",
        "Does the class meet every week? Check **Repeat every week** and type the **Number of weeks**. The list shows every date.",
        "Choose **Add session**. For a series, the button says how many, for example **Add 6 sessions**.",
        "Open a session, write what you'll do under **Plan**, and choose **Save plan**.",
      ],
      picture: { image: sessions, alt: "The form for new sessions, filled in for a workshop that repeats for six weeks, with the list of its dates and the button Add 6 sessions." },
      result: "Once the class is published, students see the sessions on the class page and in their calendar.",
      notes: [
        "Nobody gets a notification about a new session.",
        "Students can read the plan as soon as you save it.",
        "If you leave **Place** or **Online room** empty, the session uses the one from the class settings.",
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "schedule dates weekly series lesson plan calendar",
    },
    {
      id: "invite-students",
      title: "Publish the class and invite students",
      steps: [
        "In the admin console, choose **Classes**, then **Draft**, and open your class.",
        "Choose **Publish class**, then choose **Publish class** again to confirm.",
        "Under **Invite students**, choose **Copy join link**, and share the link with your students. Is there no link? With **Added by a teacher**, there's no code. Go on with step 5.",
        "Are you together in a room? Choose **Show on screen**. It fills the projector with the class code and a QR code to scan.",
        "Do you want to add someone yourself? Choose **People**, then **Add a student**. Search for the name and choose **Add**.",
      ],
      picture: { image: invite, alt: "The overview of a published class, with the class code, its QR code, and the buttons Copy join link and Show on screen on the right, and the tab People at the top." },
      result: "Your students are listed under **People**.",
      notes: [
        "Students you add yourself get a notification. You don't get one when somebody joins with the code, so look at **People**.",
        "A published class can't become a draft again, but you can keep adding to it and changing it.",
        "Did the code reach the wrong people? Choose **New code**. The old code and link stop working, and your students stay in the class.",
        `Do you teach together with someone? Choose **Add a co-teacher** under **People**. It has to be another student leader or ${CLUB.advisor.name}.`,
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "code qr link enroll add remove student co-teacher open",
    },
    {
      id: "take-attendance",
      title: "Run a session and take attendance",
      steps: [
        "In the admin console, choose **Classes**. On the dark card **Today**, choose **Take attendance** next to your session.",
        "Is it online? Choose **Online room** at the top. Your meeting opens in a new tab.",
        "Under **Attendance**, mark everyone who isn't there on time: **Late**, **Excused**, or **Absent**.",
        "Choose **Mark everyone present** for all the others.",
        "After class, write a **Recap** for students who missed it, and choose **Save recap**.",
      ],
      picture: { image: attendance, alt: "The attendance list of a session. One student is marked late, and the button Mark everyone present fills in the others." },
      notes: [
        "Attendance opens 30 minutes before the start. Earlier in the day, the button is called **Open session**. Choose a mark again to clear it.",
        "You can correct it on any day after that: open your class, choose **Sessions**, then **Past**, and open the session.",
        "Being present or late earns students XP. Correcting the mark later doesn't take it back.",
        "Each student sees only their own attendance. Everyone in the class can read the recap.",
        "Students can open the online room from 15 minutes before the start.",
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "teach live online meeting present absent late excused recap room",
    },
    {
      id: "post-update",
      title: "Post an update to the class",
      intro: "Tell the class what to bring, what changed, or what went well.",
      steps: [
        "Open your class. Under **Class updates**, choose **Write an update**.",
        "Type your message.",
        "Choose **Post update**.",
      ],
      result: "The update is on the class page, and every student gets a notification.",
      notes: [
        "**Pin** keeps an update at the top. **Edit** corrects it, without another notification.",
        "Students can't reply to an update. Ask them to use **Q&A** for questions.",
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "message news tell students notify remind pin",
    },
    {
      id: "add-materials",
      title: "Share materials",
      steps: [
        "Open your class, choose **Materials**, then **Add material**.",
        "Choose what to add. A **Handout** is a page you write here. A **Link** opens another website. The rest is already on this site.",
        "Fill in the form. Does it belong to one session? Pick it under **Session**.",
        "Choose **Add material**.",
      ],
      picture: { image: materials, alt: "The form Add material with its six kinds at the top, a handout with a title and text, and the button Add material." },
      result: "Students find it under **Materials** in the class, and on the page of the session you picked.",
      notes: [
        "Nobody gets a notification. If students should read it now, [post an update](/guide/leaders/classes#post-update).",
        "You can't upload files. Write a handout, or link to your document.",
        "In the list, the arrows change the order, the pencil edits, and the trash can removes.",
        "On a phone, swipe the row of tabs to the left to find **Materials**.",
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "handout worksheet link file upload lesson quiz resource document",
    },
    {
      id: "change-session",
      title: "Move or cancel a session",
      steps: [
        "Open your class, choose **Sessions**, and open the session.",
        "To move it, change the date, the time, or the place under **Details**. Then choose **Save session**.",
        "To call it off, choose **Cancel session**. Write the **Reason students will see**, and choose **Cancel session** again.",
      ],
      result: "Every student in the class gets a notification. A cancelled session stays on the list, with your reason.",
      notes: [
        "Did you cancel the wrong one? **Restore session** puts it back, and students are told.",
        "A new title or a new online room doesn't send a notification. [Post an update](/guide/leaders/classes#post-update) if students should know.",
        "**Delete session** is for one you added by mistake. Students aren't told.",
        "You can't cancel a session while someone is marked present or late. Clear those marks first.",
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "reschedule postpone call off delete change time place",
    },
    {
      id: "end-class",
      title: "End a class",
      steps: [
        "Open your class. Under **Class status**, choose **Archive class**.",
        "Choose **Archive class** again to confirm.",
      ],
      result: "Students can still look back at the materials, their grades, and your feedback. Nobody can join or turn anything in anymore.",
      notes: [
        "You can still grade and return work that is waiting for you.",
        "You find the class under **Archived** on the **Classes** page. **Reopen class** undoes it.",
        "Did you create a class by mistake? Choose **Settings**, then **Delete class**. This only works while nobody has turned in any work.",
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "archive close finish delete reopen over",
    },
  ],
};
