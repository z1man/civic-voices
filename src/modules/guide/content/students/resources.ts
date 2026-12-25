import { CLUB } from "@/config/club";
import find from "../../images/students-resources-find.webp";
import report from "../../images/students-resources-report.webp";
import share from "../../images/students-resources-share.webp";
import template from "../../images/students-resources-template.webp";
import type { GuideSection } from "../../types";

export const resources: GuideSection = {
  id: "resources",
  title: "Resource library",
  emoji: "books",
  tone: "grape",
  summary: "Find templates, guides, and links, and share your own.",
  under13: "share links, write guides, mark things as helpful, and report broken links",
  tasks: [
    {
      id: "find",
      title: "Find a guide, a template, or a link",
      steps: [
        "Choose **Resources** in the menu.",
        "Type a word into the search box and choose **Search**. Or choose a topic, such as **Speaking**.",
        "To see one kind only, choose a type, such as **Articles** or **Templates**.",
        "Open a card to read what it is and who it's for.",
        "Is it on another site? Choose the button next to its address, such as **Open article**. It opens in a new tab.",
      ],
      picture: { image: find, alt: "The library after a search: the search box, the types with Articles chosen, and two cards." },
      notes: [
        `**Staff picks** are what the student leaders and ${CLUB.advisor.name} recommend. **Collections** are short lists for one goal, such as a first speech.`,
        "Other sites don't belong to the club. Don't give them your name or address.",
        "Did it help you? Choose **Helpful** on its page. Others see how many people did, but not who.",
      ],
      links: [{ label: "Resources", href: "/resources" }],
      keywords: "library search article video tool website topic",
    },
    {
      id: "save",
      title: "Save something for later",
      steps: [
        "Choose **Resources** in the menu, and then the small bookmark at the top right of a card. When the card is open, choose **Save** instead.",
        "To find it again, choose **Resources** in the menu, then **Saved** at the top.",
        "To take it off your list, choose the bookmark again.",
      ],
      notes: ["Your list is private. Nobody else sees what you saved."],
      links: [{ label: "Saved", href: "/resources/saved" }],
      keywords: "bookmark favorite list keep remember",
    },
    {
      id: "use-template",
      title: "Copy a template into a document, or print it",
      intro: "Templates have parts to fill in, such as the outline of a speech. You can't type into them on the page, so take one with you.",
      steps: [
        "Choose **Resources** in the menu. Scroll down to **Browse everything**, and choose **Templates**. On a phone, swipe that row to the left to find it.",
        "Open the template you need.",
        "To type in it, choose **Copy to a document**. Then open an empty document, for example in Google Docs or Word, and paste.",
        "To fill it in by hand, choose **Print or save as PDF**.",
      ],
      picture: { image: template, alt: "The start of a template, with a table to fill in and the buttons Copy to a document and Print or save as PDF above it." },
      notes: [
        "Does it say **Open template** instead? Then the template is on another site.",
        "Guides that were written here have the same two buttons.",
      ],
      links: [{ label: "Templates", href: "/resources?kind=template" }],
      keywords: "worksheet outline planner download pdf print google docs word",
    },
    {
      id: "share",
      title: "Share a link with the club",
      intro: "Did a page, a video, or a tool help you learn something? Suggest it for the library.",
      steps: [
        "Choose **Resources** in the menu, then **Share a resource**.",
        "Choose **A link**, and paste the address of the page into **Link**. The form tells you if the library already has it.",
        "Type a **Title**, and choose a **Type** and a **Topic**.",
        "Under **Why is it useful?**, say what it is and how it helped you.",
        "Choose **Send for approval**.",
      ],
      picture: { image: share, alt: "The form to share a link, with the address, the note that it's not in the library yet, the title, and the type." },
      result: `You see **Awaiting approval**. A student leader or ${CLUB.advisor.name} looks at the link first. When it's in the library, you get a notification and 8 XP.`,
      notes: [
        "Share what is free, right for grades 6 to 11, and works without an account.",
        "**Shared by you** lists what you sent. If something says **Not approved**, choose **Edit** next to it, change it, and send it again.",
        "The form keeps what you typed as long as this browser tab is open.",
      ],
      links: [{ label: "Share a resource", href: "/resources/new" }, { label: "Shared by you", href: "/resources/shared" }],
      keywords: "add suggest recommend website video upload",
    },
    {
      id: "write",
      title: "Write a guide or a template yourself",
      steps: [
        "Choose **Resources** in the menu, then **Share a resource**, then **Something you wrote**.",
        "Type a **Title**, and choose a **Type** and a **Topic**. A **Guide** explains something. A **Template** has parts to fill in.",
        "Under **Why is it useful?**, say what it helps with.",
        "Write your text under **Your guide** or **Your template**. **Start from a simple layout** gives you something to change instead of an empty page.",
        "Choose **Send for approval**.",
      ],
      result: "You see **Awaiting approval**. Once it's approved, every member can read, print, and copy it.",
      notes: [
        "Use your own words, or say where an idea comes from.",
        "Your display name is on it. Leave out personal details about yourself and others.",
        "If you change it later, it's checked again.",
      ],
      links: [{ label: "Share a resource", href: "/resources/new" }],
      keywords: "create publish own handout checklist how-to",
    },
    {
      id: "report-problem",
      title: "Tell someone about a broken link",
      steps: [
        "Choose **Resources** in the menu, and open the resource.",
        "Choose **Tell us about a broken link**. On a phone, scroll down to it. For something that was written here, it's called **Tell us about a mistake**.",
        "Under **Tell us more**, say what happened.",
        "Choose **Send feedback**.",
      ],
      picture: { image: report, alt: "The page of a resource, with what it is on the left and the link Tell us about a broken link on the right." },
      result: "Your message opens. You get a notification when someone answers.",
      notes: [
        `Only you, ${CLUB.advisor.name}, and the AI assistant that helps build this site can read it.`,
        "Is something on that page not okay for students? Write that, too.",
        "**Feedback** in the menu lists all your messages.",
      ],
      links: [{ label: "Feedback", href: "/feedback" }],
      keywords: "error dead link not working wrong mistake typo page not found",
    },
  ],
};
