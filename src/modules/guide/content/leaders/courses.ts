import { CLUB } from "@/config/club";
import lesson from "../../images/leaders-courses-lesson.webp";
import publish from "../../images/leaders-courses-publish.webp";
import quiz from "../../images/leaders-courses-quiz.webp";
import type { GuideSection } from "../../types";

export const courses: GuideSection = {
  id: "courses",
  title: "Courses and quizzes",
  emoji: "graduation-cap",
  tone: "grape",
  summary: "Write lessons and quizzes, try them out, and publish them.",
  tasks: [
    {
      id: "course",
      title: "Start a course",
      intro: "A course is a few short lessons that members take on their own, whenever they like. It starts as a draft that only leaders and the advisor see.",
      steps: [
        "Open the **Admin console**, choose **Courses**, and then **New course**.",
        "Type a **Course title**. Choose the **Subject**, which decides where members find it: **Write**, **Speak**, or **Engage**. Choose the **Level**, too.",
        "Write a **Short summary**. Under **What members will learn**, say what they can do afterwards.",
        "Does the course state facts, for example about a law? Choose **Add source**, and give the name and the web address of the page they come from.",
        "Choose **Create course draft**, then **Open your course editor**.",
      ],
      result: "The page of your course opens, and **Publication** says that it's a draft. Now it needs its first lesson.",
      notes: ["You can change everything later. **Save course details** saves it.", "Courses and lessons can't be deleted, only moved back to draft."],
      links: [{ label: "Courses in the console", href: "/admin/courses" }],
      keywords: "create new curriculum write teach",
    },
    {
      id: "lesson",
      title: "Write a lesson",
      intro: "One idea per lesson, about ten minutes long, with something to try. Three questions at the end show learners what stuck.",
      steps: [
        "Open your course and choose **Add lesson**.",
        "Fill in the **Lesson title**, the minutes, and a **One-sentence summary**.",
        "Write the lesson under **Lesson reading & activity**. **Preview** above the text shows how it will look.",
        "Write the three questions. Type the choices, select the right one, and explain why it's right.",
        "Choose **Create lesson draft**, then **Review & publish your lesson**.",
      ],
      picture: { image: lesson, alt: "The first of the three questions, with three choices, the right one selected, and an explanation." },
      result: "The lesson is saved as a draft, and you can go over it again.",
      notes: [
        "Nothing is saved before step 5, and the lesson needs all three questions. Write long texts in a document first and paste them in.",
        "Learners see the right answers and your explanations after they've answered all three.",
      ],
      links: [{ label: "Courses in the console", href: "/admin/courses" }],
      keywords: "questions checks answer explanation text markdown",
    },
    {
      id: "publish",
      title: "Preview and publish a course",
      steps: [
        "Open the lesson in your course and choose **Preview lesson**. Read it as a member would.",
        "Go back and choose **Publish lesson** under **Publication**. On a phone, that's at the end of the page. Do this for every lesson that's ready.",
        "Open the course itself. Choose **Preview course** for a last look, and go back.",
        "Choose **Publish course** under **Publication**.",
      ],
      picture: { image: publish, alt: "A lesson in the editor with the buttons Preview lesson and Publish lesson." },
      result: "Members find the course under **Courses**.",
      notes: [
        "Save your changes first. Publishing doesn't save them.",
        "A course needs at least one published lesson. Lessons that are still drafts stay hidden.",
        "Later changes are visible to members as soon as you save them.",
        "**Move course to draft** hides it again. Members keep their progress, notes, and certificates.",
      ],
      links: [{ label: "Courses in the console", href: "/admin/courses" }, { label: "Courses for members", href: "/learn" }],
      keywords: "release visible draft unpublish hide",
    },
    {
      id: "public-course",
      title: "Work on a course that visitors can see",
      intro: `Courses with the label **Public** are also on the public website. Only ${CLUB.advisor.name} changes what visitors read there, but you can prepare new lessons.`,
      steps: [
        "Open the course. A note at the top reminds you that it's public.",
        "Choose **Add lesson**, and write the lesson as a draft.",
        `Tell ${CLUB.advisor.name} that it's ready. She reads it and publishes it.`,
      ],
      notes: [
        `Found a mistake in a published lesson? Tell ${CLUB.advisor.name}. She can fix it, or take the course off the website while you work on it.`,
        `Something wrong that can't wait? Choose **Move lesson to draft**. Is it the only published lesson? Then open the course and choose **Move course to draft**. Tell ${CLUB.advisor.name} right after.`,
      ],
      links: [{ label: "Courses in the console", href: "/admin/courses" }],
      keywords: "locked website visitors read only edit",
    },
    {
      id: "quiz",
      title: "Build a quiz",
      intro: "Members practice with quizzes on their own, and you can play the same ones together in a [live quiz](/guide/leaders/live-quiz).",
      steps: [
        "Open the **Admin console**, choose **Quizzes**, and then **Create quiz**.",
        "Type a **Title** and a **Short description**, and choose a **Topic** and a **Level**.",
        "Write the first **Question**, and choose a **Question type**.",
        "Enter the answers and mark what's right. Under **Explain the answer**, say why.",
        "Choose **Add question** below it for the next one. Five to ten are a good length.",
        "Tick **Make this quiz available to members** at the top, and choose **Save quiz** at the bottom.",
      ],
      picture: { image: quiz, alt: "A question of the type Choose all that apply, with two of its four choices ticked as right, and an explanation." },
      result: "The page of your quiz opens, with **Published quiz** at the top. Members find it under **Practice**.",
      notes: [
        "**Choose all that apply** only counts when someone finds every right choice and no wrong one.",
        "For **Short answer**, add other ways to write it under **Other accepted answers**. Capital letters don't matter.",
        "Don't tick the box if you only want to save a draft. A draft has no preview, so choose **View published quiz** right after you publish it, and take the quiz yourself.",
        "You can change a quiz later. Results that members already have stay the same.",
      ],
      links: [{ label: "Quizzes in the console", href: "/admin/quizzes" }, { label: "Practice", href: "/practice" }],
      keywords: "test questions multiple choice true false create practice",
    },
  ],
};
