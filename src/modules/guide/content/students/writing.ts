import { CLUB } from "@/config/club";
import ask from "../../images/students-writing-ask.webp";
import compare from "../../images/students-writing-compare.webp";
import editor from "../../images/students-writing-editor.webp";
import feedback from "../../images/students-writing-feedback.webp";
import review from "../../images/students-writing-review.webp";
import type { GuideSection } from "../../types";

export const writing: GuideSection = {
  id: "writing",
  title: "Writing Lab",
  emoji: "writing-hand",
  tone: "leaf",
  summary: "Write in private, then ask club members for feedback.",
  under13: "ask for feedback, give it, and send a piece to the blog",
  tasks: [
    {
      id: "start-piece",
      title: "Start a piece of writing",
      steps: [
        "Choose **Writing Lab** in the menu.",
        "Do you have an idea? Choose **New draft**. Then choose what it will be under **What are you writing?**, such as a story or a speech.",
        "Do you need an idea? Choose **Prompts**, find one you like, and choose **Write about this** below it.",
        "Type a **Title** and a **Word goal**, or leave them for later. Then choose **Start writing**.",
        "Write below the title. There is no save button: it saves by itself and shows **Saved** at the bottom.",
      ],
      picture: { image: editor, alt: "A piece of writing in the Writing Lab: Writing Lab in the menu on the left, the text in the middle, the word goal on the right, and Saved at the bottom." },
      result: "Your piece is on **My desk** in the Writing Lab, under **Your drafts**. Open it there to go on, on any computer or phone.",
      notes: [
        `Only you can read your drafts. Your student leaders and ${CLUB.advisor.name} can't, unless you ask for feedback.`,
        "**Change goal** changes your word goal, and also the kind of writing.",
        "Did the connection drop? Keep the page open. Your words stay there and are saved when you're back online.",
      ],
      links: [{ label: "Writing Lab", href: "/writing" }, { label: "Prompts", href: "/writing/prompts" }],
      keywords: "draft essay story speech blank page idea new autosave save",
    },
    {
      id: "versions",
      title: "Go back to an earlier version",
      intro: "Save a version before you change a lot. It's a copy of your text that you can compare or bring back.",
      steps: [
        "Choose **Writing Lab** in the menu, and open your piece under **Your drafts**. Choose **Save a version** at the bottom.",
        "Under **What's in this version?** you can type a few words that help you remember. Choose **Save version**.",
        "Have you changed your text since then? Choose **Versions** to the right of the text, then **Compare**. What you added is underlined, and what you took out is crossed out.",
        "Choose **Restore version** to bring the old text back, or **Close** to keep the new one.",
      ],
      picture: { image: compare, alt: "An old version compared with the text now: new words are underlined, removed words are crossed out, and the button Restore version 1 is at the bottom." },
      result: "The old text is back. The text you had before is now a version, too, so nothing is lost.",
      notes: [
        "On a phone, **Versions** is a button above the text.",
        "Only you can see your versions. The newest 20 are kept.",
      ],
      links: [{ label: "Writing Lab", href: "/writing" }],
      keywords: "undo restore history compare changes old text copy",
    },
    {
      id: "ask-feedback",
      title: "Ask for feedback on your writing",
      intro: "Other members read a copy of your piece. They tell you what works, what you could try, and what they would like to know.",
      steps: [
        "Choose **Writing Lab** in the menu, and open your piece under **Your drafts**. Choose **Ask for feedback** at the bottom. It needs a title and at least 30 words.",
        "Under **What should readers look for?** you can ask them something, such as whether your ending is clear.",
        "Choose **Share this version**.",
      ],
      picture: { image: ask, alt: "The window Ask for feedback, which says who can read the piece, with the field What should readers look for and the button Share this version." },
      result: `If it says above your text that your piece is waiting for approval, a student leader or ${CLUB.advisor.name} checks first that it's kind and safe. You get the notification **Your draft is with readers** when that's done.`,
      notes: [
        "Every member can read this copy until you take it back. Guests can't, and it's never public.",
        "You can go on writing. Nobody sees your changes until you choose **Share my latest text**.",
        "To stop sharing, choose **Take it back** above your text, then **Take it back** again. Feedback you have stays with you.",
        "Wasn't your piece approved? Ask a student leader what to change. Then change it and share it again.",
      ],
      links: [{ label: "Writing Lab", href: "/writing" }],
      keywords: "share readers peer review take back unshare private approval",
    },
    {
      id: "use-feedback",
      title: "Read your feedback and finish your piece",
      steps: [
        "Open the notification **You have new feedback on your writing**. You also find your feedback in the **Writing Lab**, under **Feedback you received**.",
        "Read the **Glow** (what works), the **Grow** (what you could try), and the **One question** next to your text.",
        "Change your text. You decide what you use.",
        "Do you want readers to see the new text? Choose **Share my latest text**, then **Share this version**.",
        "Is your piece done? Choose **Finish** at the bottom, then **Finish it**.",
      ],
      picture: { image: feedback, alt: "A piece with its feedback on the right: a glow, a grow, and one question. The button Share my latest text is above the text, and Finish is at the bottom." },
      result: "Your piece moves to **Finished** on **My desk**. Members can't read it any more, and your feedback stays with it.",
      notes: [
        "On a phone, **Feedback** is a button above the text. The feedback opens over your text. Close it with the X to go on writing.",
        "New text that you share may have to be approved again before members can read it.",
        "**What changed since version** shows what you have changed since your reader saw the piece.",
        "Would you like to change it after all? Choose **Finished** on **My desk**, open it, and choose **Reopen**.",
      ],
      links: [{ label: "Writing Lab", href: "/writing" }],
      keywords: "glow grow question revise improve done finish reopen",
    },
    {
      id: "give-feedback",
      title: "Give feedback on someone's writing",
      steps: [
        "Choose **Writing Lab** in the menu, then **Give feedback**.",
        "Open a piece. Those that say **No feedback yet** need you most.",
        "Read it once without stopping. If the writer has a question, it's above the text. The numbers next to the text help you point to a paragraph.",
        "Fill in **Glow** (one thing that works), **Grow** (one thing to try), and **One question**. If you don't know how to begin, choose one of the beginnings below the box, such as **The strongest part was…**.",
        "Choose **Send my feedback**.",
      ],
      picture: { image: review, alt: "A member's piece with numbered paragraphs, the writer's question above it, and the boxes Glow, Grow, and One question with the button Send my feedback on the right." },
      result: `If it says **Awaiting approval**, a student leader or ${CLUB.advisor.name} reads your feedback first. Then the writer gets it.`,
      notes: [
        `Only the writer, you, your student leaders, and ${CLUB.advisor.name} can read your feedback. There are no scores.`,
        "Write about the text, not about the person. Each box needs at least 10 characters.",
        "You can still change it with **Change my feedback**. To delete it, choose **Delete**, then **Delete it**.",
      ],
      links: [{ label: "Give feedback", href: "/writing/review" }],
      keywords: "review read comment peer glow grow help writer",
    },
    {
      id: "to-blog",
      title: "Copy your piece to Blog Studio",
      intro: "In Blog Studio you write for the club's public blog. You can take a finished piece there with you.",
      steps: [
        "Choose **Writing Lab** in the menu, and open your piece under **Your drafts**. If you've finished it already, choose **Finished** first.",
        "Isn't it finished yet? Choose **Finish**, then **Finish it**.",
        "Choose **Send to Blog Studio**, then **Send the copy**.",
        "The copy opens in Blog Studio. [Write for the blog](/guide/students/blog) explains what to do next.",
      ],
      result: "The copy is a private draft. Nobody else can read it until you submit it.",
      notes: [
        "It's a copy: when you change one of them, the other one stays as it is.",
        "To find the copy again, choose **Blog Studio** in the menu. It's under **Drafts**.",
      ],
      links: [{ label: "Writing Lab", href: "/writing" }, { label: "Blog Studio", href: "/studio/blog" }],
      keywords: "publish post article public blog send",
    },
  ],
};
