import { CLUB } from "@/config/club";
import answer from "../../images/students-discussions-answer.webp";
import approval from "../../images/students-discussions-approval.webp";
import edit from "../../images/students-discussions-edit.webp";
import reply from "../../images/students-discussions-reply.webp";
import start from "../../images/students-discussions-start.webp";
import type { GuideSection } from "../../types";

export const discussions: GuideSection = {
  id: "discussions",
  title: "Forum and Q&A",
  emoji: "speech-balloon",
  tone: "sky",
  summary: "Talk things through, ask questions, and help others.",
  under13: "post, react, ask, answer, and mark answers as helpful",
  tasks: [
    {
      id: "start-discussion",
      title: "Start a discussion",
      intro: "The forum is for ideas, projects, and everything you'd like to talk about with the club.",
      steps: [
        "Choose **Forum** in the menu, then **Start a discussion**.",
        "Choose the **Category** that fits best, such as **Civic Ideas** or **Speech Practice**.",
        "Type a **Title** that says what it's about.",
        "Write **Your post**. Choose **Preview** to see how it will look.",
        "Choose **Post discussion**.",
      ],
      picture: { image: start, alt: "The form for a new discussion, with the title, the text box Your post, and the button Post discussion." },
      result: "Your discussion opens. If it says **Awaiting approval**, [others can't read it yet](/guide/students/discussions#approval).",
      notes: [
        "Everyone who is signed in can read the forum. Leave out last names, phone numbers, addresses, and other people's secrets.",
        "What you type isn't saved before you post it. If you want to leave the page earlier, it asks you first.",
        "Maybe someone started this discussion already. Look under **Find a discussion** on the forum page.",
      ],
      links: [{ label: "Forum", href: "/forum" }, { label: "Start a discussion", href: "/forum/new" }],
      keywords: "post write new thread topic talk chat",
    },
    {
      id: "reply",
      title: "Reply and react",
      steps: [
        "Choose **Forum** in the menu, and open a discussion under **Latest discussions**. To see more, open a category.",
        "Do you like what someone wrote? Choose one of the small pictures under it, such as the thumbs up. Choose it again to take it back.",
        "Do you want to say something? Type it into **Your reply** at the bottom of the page.",
        "Choose **Post reply**.",
      ],
      picture: { image: reply, alt: "A reply with four small pictures to react with, and below it the text box Your reply and the button Post reply." },
      result: "Your reply is the last one on the page. As soon as others can read it, the person who started the discussion gets a notification.",
      notes: [
        "Others see how many people reacted, but not who.",
        "Is there no text box? Some discussions are locked, and the page says so.",
      ],
      links: [{ label: "Forum", href: "/forum" }],
      keywords: "answer comment like emoji reaction thumbs up",
    },
    {
      id: "ask-question",
      title: "Ask a question",
      intro: "Q&A is for questions that have an answer. For opinions and ideas, [start a discussion](/guide/students/discussions#start-discussion).",
      steps: [
        "Choose **Q&A** in the menu. Type a word from your question into the search box and choose **Search**. Maybe someone asked it already.",
        "If not, choose **Ask a question**.",
        "Type **Your question** in one sentence. Under **Details**, say what you've already tried.",
        "Choose one to three **Topics**.",
        `Would you like ${CLUB.advisor.name} to look at it? Turn on **Ask the advisor**.`,
        "Choose **Post question**.",
      ],
      result: "Your question opens. It may [wait for approval](/guide/students/discussions#approval) first. You get a notification when someone answers.",
      notes: [
        "**Ask the advisor** doesn't make your question private. Everyone who is signed in can read it, and other members can answer.",
        `Is it something personal? Talk with ${CLUB.advisor.name} instead.`,
      ],
      links: [{ label: "Q&A", href: "/qa" }, { label: "Ask a question", href: "/qa/ask" }],
      keywords: "help stuck teacher advisor how do i",
    },
    {
      id: "answer",
      title: "Answer a question, and mark what helped",
      steps: [
        "Choose **Q&A** in the menu, then **Unanswered**, and open a question you know something about.",
        "Type **Your answer** and choose **Post answer**.",
        "Did someone else write a good answer? Choose **Helpful** under it.",
        "Did an answer solve your own question? Choose **Accept answer** under it.",
      ],
      picture: { image: answer, alt: "Two answers to a question, each with the buttons Helpful and Accept answer below it." },
      result: "The answer you accept moves to the top with the label **Accepted answer**, and its writer gets a notification.",
      notes: [
        "You only see **Accept answer** on questions you asked.",
        "To take it back, choose **Helpful** again, or **Unaccept**.",
        "Others see how many people found an answer helpful, but not who.",
      ],
      links: [{ label: "Q&A", href: "/qa" }],
      keywords: "best solution vote accept helpful unanswered",
    },
    {
      id: "edit-delete",
      title: "Change or delete something you wrote",
      steps: [
        "Open your post. To find a discussion you started, open its category in the **Forum** and choose **Started by me**.",
        "Choose the button with three dots under your post or your reply.",
        "To change it, choose **Edit discussion** or **Edit reply**. Then choose **Save changes** or **Save reply**.",
        "To delete it, choose **Delete discussion** or **Delete reply**. Then choose it again to confirm.",
      ],
      picture: { image: edit, alt: "A discussion with the button with three dots, and its open menu with Edit discussion and Delete discussion." },
      notes: [
        "In **Q&A**, there are no dots: choose **Edit** or **Delete** at the top of your question or under your answer. **Mine** lists your questions.",
        "A post you change may have to wait for approval again.",
        "Did others already reply to your discussion? Their replies stay, and your post says **Removed by the author**.",
      ],
      links: [{ label: "Forum", href: "/forum" }, { label: "Your questions", href: "/qa?filter=mine" }],
      keywords: "remove fix mistake undo correct typo",
    },
    {
      id: "approval",
      title: "See why your post is waiting",
      intro: `Before others can read what you post, a moderator usually reads it. Moderators are the student leaders and ${CLUB.advisor.name}. They check that it's kind and has nothing private in it.`,
      steps: [
        "Open your post. **Awaiting approval** means that only you and the moderators can see it for now.",
        "Do you see the line **Our safety filter noticed**? Take out what it names, such as a phone number, and save your post.",
        "Wait for the notification **Your post is live**. From then on, others can read your post.",
        "Did you get **Not approved** instead? Open your post, change it, and save it. A moderator reads it again.",
      ],
      picture: { image: approval, alt: "A discussion with the label Awaiting approval and the line Our safety filter noticed: Phone number." },
      notes: [
        "Does it say **Hidden**? A moderator took it out of sight. Change it and save it, and a moderator reads it again.",
        "Has it been waiting for days, or don't you know why it wasn't approved? Ask a student leader.",
        `${CLUB.advisor.name} can turn this check off. Then your posts appear at once, unless the safety filter notices something.`,
        "What you [share in the library](/guide/students/resources) is always checked first, and so is every [blog post](/guide/students/blog).",
      ],
      links: [{ label: "Notifications", href: "/hub/notifications" }, { label: "Community guidelines", href: "/guidelines" }],
      keywords: "pending moderation moderator invisible missing not showing rejected waiting review",
    },
  ],
};
