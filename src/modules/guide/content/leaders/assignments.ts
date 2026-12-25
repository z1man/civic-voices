import { CLUB } from "@/config/club";
import grade from "../../images/leaders-assignments-grade.webp";
import gradebook from "../../images/leaders-assignments-gradebook.webp";
import set from "../../images/leaders-assignments-set.webp";
import type { GuideSection } from "../../types";

export const assignments: GuideSection = {
  id: "assignments",
  title: "Assignments and grades",
  emoji: "clipboard",
  tone: "coral",
  summary: "Set work, read it, and return it with feedback.",
  tasks: [
    {
      id: "set-assignment",
      title: "Set an assignment",
      steps: [
        "Open your class in the admin console. Choose **Assignments**, then **New assignment**.",
        "Type a **Title** and the **Instructions**. Say what good work looks like.",
        "Set the **Points** and a **Due date**. Leave **Points** empty if you want to give feedback without a score.",
        "Under **Rules**, decide if you want to **Accept late work** and **Allow revisions**.",
        "Choose **Publish assignment**. Or choose **Save as draft**, and publish it later.",
      ],
      picture: { image: set, alt: "The form for a new assignment, with its title and instructions, the points and the due date, the two rules, and the button Publish assignment." },
      result: "Every student in the class gets a notification, and sees the assignment on the **Classes** page and in the calendar.",
      notes: [
        "If you don't change the time, work is due at 11:59 PM that day.",
        "Students write their answer on the site, or add a link to a document.",
        "Is it a speech? Ask for the text or the notes. You can only grade what students turn in here.",
        "You can change an assignment later with **Edit**. Students only get a notification when the due date moves.",
        "When a student turns in work, you get a notification.",
        `Does someone never turn anything in? Ask ${CLUB.advisor.name} before you talk to the student. Members under 13 can't turn in work until a parent has agreed.`,
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "homework task create publish due date points late draft",
    },
    {
      id: "grade-work",
      title: "Read work, grade it, and return it",
      intro: "There are two buttons, and the difference matters. **Save** keeps the score and your feedback between teachers. **Return to student** shows them to the student.",
      steps: [
        "Open your class. Under **Waiting for you**, choose **Start grading**.",
        "Read the work. **Assignment instructions** below it shows what you asked for.",
        "Type a **Score** and your **Feedback**: what worked, and one thing to try next.",
        "Not sure yet? Choose **Save**. The student doesn't see anything, and you can come back to it.",
        "All done? Choose **Return to student**. The student sees the score and the feedback, and gets a notification.",
        "Choose **Grade next** to go on with the next student.",
      ],
      picture: { image: grade, alt: "A student's letter on the left. On the right, the score, the feedback, the buttons Return to student and Save, and the link to the next student." },
      notes: [
        "Work you saved stays under **Waiting for you**, marked **Not returned**. If you go to another page or back without choosing a button, your text is saved the same way.",
        "To correct something you already returned, choose **Gradebook**, and then the score. Change it, and choose **Update returned work**. The student gets a notification.",
        `Scores and feedback are private. Only the student, the teachers of the class, and ${CLUB.advisor.name} can see them. Never talk about them with classmates.`,
        `A yellow note above the work means the site noticed something, such as a phone number. If anything in the work worries you, tell ${CLUB.advisor.name}.`,
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "score mark feedback return save private correct comments",
    },
    {
      id: "revisions",
      title: "Let students improve their work",
      intro: "Students can work on something you returned, and turn it in again. That never makes work late that was on time, even after the due date.",
      steps: [
        "Open the assignment and choose **Edit**. Make sure that **Allow revisions** is checked, and choose **Save assignment**.",
        "A new version comes back to **Waiting for you**, as **Version 2**. Choose **Start grading**.",
        "Open **What you gave the last version** to see your old score and feedback. **Start from this** puts them back into the form.",
        "Change what's different now, and choose **Return to student**.",
      ],
      notes: [
        "While a student is working on a new version, you see **Revising** next to the name. You can read it once it's turned in.",
        "Once a new version is turned in, the old score doesn't count anymore. The student sees a score again when you return the new version.",
        "Only the newest version is kept.",
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "revise resubmit second try version again redo",
    },
    {
      id: "more-time",
      title: "Give more time, or stop taking work",
      steps: [
        "Open your class, choose **Assignments**, and open the assignment.",
        "To give more time, choose **Edit**. Pick a later **Due date**, and choose **Save assignment**.",
        "To stop taking work, choose **Close assignment**, then choose **Close assignment** again to confirm.",
      ],
      result: "Students get a notification about a new due date, but not when you close an assignment.",
      notes: [
        "A due date is for the whole class. If one student needs more time, keep **Accept late work** on.",
        "Work that is on time under the new date isn't marked late anymore.",
        "You can still grade the work in a closed assignment. **Reopen assignment** takes new work again.",
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "extend extension deadline late close reopen due date",
    },
    {
      id: "gradebook",
      title: "Use the gradebook",
      steps: [
        "Open your class and choose **Gradebook**.",
        "Each row is a student, and each column is an assignment. **Average** counts the scores you returned.",
        "Choose a score or **To grade** to open that work.",
        "Choose **Download CSV** for a file that opens in a spreadsheet.",
      ],
      picture: { image: gradebook, alt: "The gradebook of a class: a row for each student with the average and the scores, one piece of work to grade, and the button Download CSV." },
      notes: [
        "A dotted line under a score means that you saved it but didn't return it. The student can't see it, and it doesn't count yet.",
        "An assignment with more points counts more in the average.",
        "The file has names, usernames, returned scores, and attendance. It's private: don't share it, and delete it when you're done.",
        "On a phone, swipe the row of tabs to the left to find **Gradebook**.",
      ],
      links: [{ label: "Classes in the console", href: "/admin/classes" }],
      keywords: "grades average scores export spreadsheet excel csv missing overview",
    },
  ],
};
