import { CLUB } from "@/config/club";
import changes from "../../images/leaders-blog-changes.webp";
import publish from "../../images/leaders-blog-publish.webp";
import takeDown from "../../images/leaders-blog-take-down.webp";
import type { GuideSection } from "../../types";

export const blog: GuideSection = {
  id: "blog",
  title: "Blog review",
  emoji: "newspaper",
  tone: "berry",
  summary: "Help writers get their articles ready for the public blog.",
  tasks: [
    {
      id: "publish",
      title: "Review a post and publish it",
      intro: "The blog is open to everyone on the internet, so a leader or the advisor reads every post first. You get a notification when one is ready.",
      steps: [
        "Open the **Admin console** and choose **Blog review**. New posts are under **In review**.",
        "Go through **Before you publish** on the same page. It lists the five things to check.",
        "Open the post and read all of it, exactly as it will look on the blog.",
        "Is everything right? Choose **Publish**, then **Publish** again.",
      ],
      picture: { image: publish, alt: "A post as it will look on the blog, and next to it the decision with the buttons Publish, Request changes, and Decline." },
      result: "The post is on the public blog and the home page, and its writer gets a notification.",
      notes: [
        "On a phone, the buttons are below the post. **Go to the decision** takes you there.",
        "**Automatic check** tells you what the site noticed, such as a phone number. Read that part twice. To publish anyway, you confirm that it's fine.",
        `You can't review your own posts. Another leader or ${CLUB.advisor.name} does that.`,
      ],
      links: [{ label: "Blog review", href: "/admin/blog" }, { label: "The public blog", href: "/blog" }],
      keywords: "article approve check public",
    },
    {
      id: "changes",
      title: "Ask the writer for changes",
      intro: "Most good posts need one more round. Your note decides whether the writer enjoys it.",
      steps: [
        "Open the post in **Blog review** and choose **Request changes**.",
        "Under **Your note to the writer**, start with something that works. Then name one or two things to change, and say where.",
        "Choose **Send note**.",
      ],
      picture: { image: changes, alt: "The window Ask for changes, with a friendly note to the writer and the button Send note." },
      result: "The post goes back to its writer, who gets a notification and sees your note with your name. When they submit it again, it's back under **In review**.",
      notes: [
        "Ask for what makes the post clearer, safer, or correct. How it sounds is up to the writer.",
        `**Decline** also needs a note, but the writer can't submit that post again. Use it only when changes can't help, and ask ${CLUB.advisor.name} if you aren't sure.`,
      ],
      links: [{ label: "Blog review", href: "/admin/blog" }],
      keywords: "note feedback reject decline revise",
    },
    {
      id: "take-down",
      title: "Take a post down",
      intro: "A writer can ask for it at any time, without a reason. Do it the same day.",
      steps: [
        "Open **Blog review** and choose **Published**. A post with a request has the label **Writer asked to take it down**.",
        "Open the post and choose **Unpublish**.",
        "Add a **Note to the writer** if you like, and choose **Unpublish** again.",
      ],
      picture: { image: takeDown, alt: "A published post with the writer's request to take it down, and the button Unpublish." },
      result: "The post is gone from the blog and the home page. It's the writer's private draft again, and the writer gets a notification.",
      notes: [
        "You get a notification when a writer asks, and **Blog review** shows it at the top.",
        "Does something have to go right away, although nobody asked for it, such as an address? Do the same, and say in the note what has to change. The post goes back to the writer with the label **Changes requested**.",
      ],
      links: [{ label: "Published posts", href: "/admin/blog?status=published" }],
      keywords: "remove delete unpublish hide request",
    },
    {
      id: "edit",
      title: "Fix a small mistake in a published post",
      steps: [
        "Open **Blog review**, choose **Published**, and open the post.",
        "Choose **Edit post** and fix the mistake.",
        "Choose **Save changes**.",
      ],
      result: "The change is on the blog at once, and the writer gets a notification.",
      notes: ["Only fix small things, such as a typo or a wrong date. For anything bigger, talk with the writer first."],
      links: [{ label: "Published posts", href: "/admin/blog?status=published" }],
      keywords: "typo correct change",
    },
  ],
};
