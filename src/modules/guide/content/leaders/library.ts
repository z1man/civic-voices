import { CLUB } from "@/config/club";
import approve from "../../images/leaders-library-approve.webp";
import collection from "../../images/leaders-library-collection.webp";
import links from "../../images/leaders-library-links.webp";
import type { GuideSection } from "../../types";

export const library: GuideSection = {
  id: "library",
  title: "Resource library",
  emoji: "books",
  tone: "sky",
  summary: "Approve what members share, add guides and links, and keep them working.",
  tasks: [
    {
      id: "approve",
      title: "Approve what a member shared",
      intro: "Shared links and guides always wait for a second person, because a link can lead anywhere.",
      steps: [
        "Open the notification **A resource is waiting for approval**. You can also open the **Admin console**, choose **Resources**, then **Waiting**, and then **Review**.",
        "Open the link, or read the whole text. Is it free, safe for ages 11 to 17, and what the description says?",
        "Choose **Approve**.",
        "Is it not right for the library? Choose **Don't approve**, write a **Note**, and choose **Don't approve** again.",
      ],
      picture: { image: approve, alt: "A shared link that is waiting, with the question to answer first and the buttons Approve and Don't approve." },
      result: "The person who shared it gets a notification either way. What you approve is in the library for every member.",
      notes: [
        "Your note is only for the records. Tell the person yourself what was wrong. They can change it and send it again.",
        `You can't approve what you added yourself. Another leader or ${CLUB.advisor.name} does that.`,
      ],
      links: [{ label: "Waiting resources", href: "/admin/resources?view=pending" }],
      keywords: "review link shared submission waiting",
    },
    {
      id: "add",
      title: "Add a link or a guide",
      intro: "Found something every member should know? Open it yourself first. It should be free, work without an account, and be right for ages 11 to 17.",
      steps: [
        "Open the **Admin console**, choose **Resources**, and then **Add a club pick**.",
        "Choose **A link** and paste the address. Or choose **Something you wrote** to write a guide or a template here.",
        "Fill in the **Title**, choose a **Type** and a **Topic**, and say under **Why is it useful?** what it helps with. Something you wrote goes under **Your guide** or **Your template**.",
        "Choose **Send for approval**.",
      ],
      result: `Another leader or ${CLUB.advisor.name} looks at it. After that, every member can find it.`,
      notes: [
        "The library doesn't show your name. If you want it there, choose **Share it as a member** below the form.",
        "**Start from a simple layout** gives a new guide or template its headings.",
        `When ${CLUB.advisor.name} adds something, the button says **Add to the library**, and members can see it at once.`,
      ],
      links: [{ label: "Add a club pick", href: "/admin/resources/new" }],
      keywords: "club pick share template article video upload",
    },
    {
      id: "favorites",
      title: "Choose staff picks",
      intro: "Staff picks are the favorites at the top of the library. Change them now and then, so there's something new to see.",
      steps: [
        "Open the **Admin console** and choose **Resources**.",
        "Find the resource in the list. The search field and **Filter** help.",
        "Choose **Staff pick** next to it. Choose it again to take it off.",
      ],
      result: "It's under **Staff picks** on the first page of the library.",
      notes: [
        "The first page has room for the newest three or four. **All staff picks** there shows the rest.",
        "You can't pick something you added yourself.",
      ],
      links: [{ label: "Resources in the console", href: "/admin/resources" }, { label: "The library", href: "/resources" }],
      keywords: "favorite feature highlight star recommend",
    },
    {
      id: "collection",
      title: "Build a collection",
      intro: "A collection is a short reading list for one goal, such as a first debate.",
      steps: [
        "Open the **Admin console**, choose **Resources**, then **Collections**, and then **New collection**.",
        "Type a **Title** and **What it helps with**, choose a picture and a color, and choose **Create collection**.",
        "Under **Add resources**, search for what belongs in it, and choose **Add** next to each one.",
        "Put them in the best order with the arrows under **Reading order**.",
        "Choose **Publish**. Until then, only leaders and the advisor see it.",
      ],
      picture: { image: collection, alt: "A new collection with two resources in reading order, the search under Add resources, and the button Publish." },
      result: "Every member finds it in the library under **Collections**. It's the last one there. To move it forward, use the arrows on the **Collections** page of the console.",
      notes: [
        "Five or six resources are plenty. 24 is the limit.",
        "**Unpublish** makes it a draft again. The resources in it stay in the library.",
      ],
      links: [{ label: "Collections", href: "/admin/resources/collections" }],
      keywords: "reading list set group order",
    },
    {
      id: "links",
      title: "Keep the links working",
      intro: "Pages move and disappear. When nobody has looked at a link for six months, it shows up on a list for you.",
      steps: [
        "Open the **Admin console**, choose **Resources**, and then **Links to check**.",
        "Choose the name of the website to open the link in a new tab.",
        "Does it work, and is it still right for members? Choose **Mark as checked**.",
        "Has the page moved? Choose **Edit**, paste the new address into **Link**, and choose **Save changes**.",
        "Is it gone? Choose **Archive**, then **Archive** again.",
      ],
      picture: { image: links, alt: "Three links to check, each with the buttons Mark as checked, Edit, View, and Archive." },
      notes: [
        "A new address has to be approved by someone else before members see the resource again.",
        `When a member tells us about a broken link, the message goes to ${CLUB.advisor.name}. If she passes it on to you, search for the resource under **In the library**.`,
        "**Archived** keeps what you took out. **Restore**, and **Restore** again, puts it back.",
        `You can't archive what you added yourself. Another leader or ${CLUB.advisor.name} does that.`,
      ],
      links: [{ label: "Links to check", href: "/admin/resources?view=check" }],
      keywords: "broken dead url archive restore verify",
    },
  ],
};
