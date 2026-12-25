import { CLUB } from "@/config/club";
import certificate from "../../images/students-courses-certificate.webp";
import checks from "../../images/students-courses-checks.webp";
import notes from "../../images/students-courses-notes.webp";
import resume from "../../images/students-courses-resume.webp";
import type { GuideSection } from "../../types";

export const courses: GuideSection = {
  id: "courses",
  title: "Courses and certificates",
  emoji: "graduation-cap",
  tone: "sky",
  summary: "Learn at your own pace, keep notes, and earn a certificate.",
  tasks: [
    {
      id: "take-course",
      title: "Take a course",
      intro: "A course is a set of short lessons that you read on your own, whenever you like.",
      steps: [
        "Choose **Courses** in the menu, and open a course under **Find your next idea**.",
        "Choose **Start course**. On a phone, it's below the list of lessons. The first lesson opens.",
        "Read the lesson and try its activity.",
        "Go to **Check your understanding** at the end. Answer the three questions, and choose **Complete lesson & see feedback**.",
        "Read the explanations, then choose **Next lesson**.",
      ],
      picture: { image: checks, alt: "The last of the three questions at the end of a lesson, with an answer chosen, and the button Complete lesson & see feedback below it." },
      result: "You see **Lesson complete. Nicely done.**, and the course page marks the lesson as **Completed**.",
      notes: [
        "Wrong answers are fine. A lesson counts as soon as you have answered all three questions.",
        "You can answer only once. Your first answers stay saved with the lesson.",
        "You don't have to go in order. Open any lesson under **Your lesson path** on the course page.",
        `Only you can see your answers. ${CLUB.advisor.name} can see how many lessons you've finished.`,
      ],
      links: [{ label: "Courses", href: "/learn" }],
      keywords: "learn lesson study start quiz questions activity",
    },
    {
      id: "continue-course",
      title: "Pick up where you left off",
      steps: [
        "Choose **Courses** in the menu. Your next lesson is at the top, under **Pick up where you left off**.",
        "Choose **Continue**.",
        "Do you want to go on with a different course? Choose **My learning**, find the course under **Your courses**, and choose **Continue with**.",
      ],
      picture: { image: resume, alt: "The Courses page: Courses in the menu on the left, the tab My learning, and the next lesson with the button Continue." },
      notes: [
        "**My Hub** shows your next lesson, too.",
        "Reading isn't enough: a lesson counts once you've answered its questions. A new course only shows up here after that. Until then, open it again under **Find your next idea**.",
        "**My learning** also shows your totals, your certificates, and your newest notes. Only you can see that page.",
      ],
      links: [{ label: "Courses", href: "/learn" }, { label: "My learning", href: "/learn/progress" }],
      keywords: "continue resume progress next lesson",
    },
    {
      id: "keep-notes",
      title: "Keep notes and find them again",
      steps: [
        "Open a lesson. The box **My notes** is next to the text. On a phone or a small screen, choose **Notes** at the bottom right.",
        "Type your note. There is no save button: it saves by itself and shows **Saved** with the date and time.",
        "To find it later, choose **Courses** in the menu, then **Notes**. Your notes are sorted by course.",
        "Do you have many? Type a word into **Search your notes** and choose **Search**.",
        "Choose **Open lesson** to go back to the lesson, where you can also change the note.",
      ],
      picture: { image: notes, alt: "A lesson with the box My notes on the right. Below the note you see when it was saved." },
      notes: [
        `Only you can read your notes. Your leaders and ${CLUB.advisor.name} can't.`,
        "Each lesson has one note, with room for 5,000 characters.",
        "**Print notes** prints them or saves them as a PDF. To delete one, choose **Delete**, then **Delete note**.",
      ],
      links: [{ label: "Notes", href: "/learn/notes" }],
      keywords: "write down remember search print delete",
    },
    {
      id: "certificate",
      title: "Get your certificate",
      intro: "You earn a certificate for every course you finish.",
      steps: [
        "Finish every lesson of a course. After the last one you see **Course complete**.",
        "Choose **View your certificate**.",
        "Check your name. It's the display name from your profile. If you want to change it, choose **Settings** below the certificate.",
        "Choose **Print or save as PDF**. In the window that opens, choose a printer or save a PDF.",
      ],
      picture: { image: certificate, alt: "A certificate with the student's name, the course, and the date, and the button Print or save as PDF above it." },
      notes: [
        "You find it again under **Certificates** in **My learning**, and on the page of the course.",
        `A printed certificate has an empty line where ${CLUB.advisor.name} can sign.`,
        "Nobody else can open your certificate page. Show people the printout or the PDF, or send them the check link from the next task.",
      ],
      links: [{ label: "My learning", href: "/learn/progress" }],
      keywords: "diploma award print pdf name finish",
    },
    {
      id: "check-certificate",
      title: "Let someone check your certificate",
      intro: "Every certificate has its own code, so a school or a parent can make sure it's real. They don't need an account.",
      steps: [
        "Open your certificate and choose **Copy check link** below it.",
        "Paste the link into an email or a form. It opens a page that says **Valid certificate**, with the course and the date.",
        "Do they have a printed copy? They can scan the QR code on it with a phone.",
        "Without a phone, they choose **Check a certificate** at the bottom of our home page, type the code from the certificate, and choose **Check certificate**.",
      ],
      notes: [
        "The page never shows your name. People compare the course and the date with the certificate you gave them.",
        "**View check page** shows you what they will see.",
      ],
      links: [{ label: "My learning", href: "/learn/progress" }],
      keywords: "verify real share proof link code qr college application",
    },
  ],
};
