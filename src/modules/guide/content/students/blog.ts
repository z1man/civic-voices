import { CLUB } from "@/config/club";
import changes from "../../images/students-blog-changes.webp";
import draft from "../../images/students-blog-draft.webp";
import share from "../../images/students-blog-share.webp";
import type { GuideSection } from "../../types";

export const blog: GuideSection = {
  id: "blog",
  title: "Write for the blog",
  emoji: "newspaper",
  tone: "berry",
  summary: "Publish an article on the club's public website.",
  under13: "write for the blog",
  tasks: [
    {
      id: "write-draft",
      title: "Write a draft",
      intro: "The blog is public, so anyone on the internet can read it. Write about a meeting, a speech, a project, or something you care about.",
      steps: [
        "Choose **Blog Studio** in the menu, then **New post**.",
        "Type a **Title**, and write your text under **Your post**.",
        "Choose a **Cover emoji**, a **Cover color**, and up to three **Topics**.",
        "Choose **Save draft** at the bottom.",
      ],
      picture: { image: draft, alt: "The page for a new post, with the title and the text on the left, the cover on the right, and the button Save draft at the bottom." },
      result: "The bottom of the page says **All changes saved**. Only you can see your draft. It's under **Drafts** in Blog Studio.",
      notes: [
        "Nothing is saved by itself, so choose **Save draft** now and then. If you leave with unsaved text, the page asks you first.",
        "Use first names only, and leave out addresses, phone numbers, and photos. Use your own words, and say who you quote.",
        "Would you like to hear what other members think first? Copy your text into a new draft in the Writing Lab, and [ask for feedback](/guide/students/writing#ask-feedback) there.",
      ],
      links: [{ label: "Blog Studio", href: "/studio/blog" }, { label: "The club's blog", href: "/blog" }],
      keywords: "article post news author publish new",
    },
    {
      id: "submit",
      title: "Send your post for review",
      intro: `A student leader or ${CLUB.advisor.name} reads every post before it goes on the blog.`,
      steps: [
        "Choose **Blog Studio** in the menu, and open your post under **Drafts**.",
        "Choose **Submit for review** at the bottom.",
        "Read the three points. If they're all true, choose **Send for review**.",
      ],
      result: "Your post is now under **Waiting for review**. You get a notification when someone has read it.",
      notes: [
        "Your text needs at least 200 characters. That's a short paragraph.",
        "You can't change it while it's waiting. Did you find a mistake? Open it and choose **Withdraw to edit**, then choose it again to confirm.",
      ],
      links: [{ label: "Blog Studio", href: "/studio/blog" }],
      keywords: "submit hand in approval reviewer withdraw",
    },
    {
      id: "changes",
      title: "Answer a request for changes",
      intro: "A reviewer may ask you to change something first. That's normal, and it makes your post better.",
      steps: [
        "Choose the bell at the top, and open the notification **A reviewer suggested changes to your post**.",
        "Read the note under **A reviewer asked for changes**.",
        "Change your text below the note, and choose **Save draft**.",
        "Choose **Resubmit for review**, then **Send for review**.",
      ],
      picture: { image: changes, alt: "A post with the reviewer's note at the top, the text below it, and the button Resubmit for review at the bottom." },
      result: "Your post is **In review** again, and you get a notification when someone has read it.",
      notes: [
        "Is the notification gone? You find the post under **Drafts** in Blog Studio, with the label **Changes requested**.",
        "Is the note unclear? The reviewer's name is below it. Ask them.",
        "**Not published** means that this post won't go on the blog. Read the note to learn why, and start a new one when you like.",
      ],
      links: [{ label: "Blog Studio", href: "/studio/blog" }],
      keywords: "revise edit feedback note resubmit declined rejected",
    },
    {
      id: "share-post",
      title: "See your post on the blog and share it",
      steps: [
        "Choose the bell at the top, and open the notification **Your post is live on the club blog!** It shows your post the way everyone sees it.",
        "Choose **Share** at the end of your post.",
        "Choose **Copy link** and paste the link into a message. Or choose **Email a link**.",
      ],
      picture: { image: share, alt: "The end of a post on the blog, with the button Share and its menu open: Copy link, Email a link, and More options." },
      result: "Everyone who opens the link can read your post. They don't need an account.",
      notes: [
        "Your display name is on it, never your username.",
        "You get 50 XP, and for your first post the badge **Published Author**.",
        "To see it again later, choose **View live** next to it in Blog Studio.",
        "Is there a mistake in it? Tell a student leader. You can't change a post that's on the blog yourself.",
      ],
      links: [{ label: "The club's blog", href: "/blog" }],
      keywords: "live published public link send parents friends",
    },
    {
      id: "take-down",
      title: "Ask to take your post down",
      steps: [
        "Choose **Blog Studio** in the menu, and open your post under **Published**.",
        "Choose **Ask to take it down**, then choose it again to confirm.",
      ],
      result: `A student leader or ${CLUB.advisor.name} takes it off the blog, usually within a day or two. You get a notification.`,
      notes: [
        `Is there something private in it? Tell ${CLUB.advisor.name} right away, too. Then it's gone faster.`,
        "Afterwards it's your private draft again, under **Drafts** in Blog Studio. You can change it and send it again, or choose **Delete post** at the bottom.",
      ],
      links: [{ label: "Blog Studio", href: "/studio/blog" }],
      keywords: "remove delete unpublish offline regret",
    },
  ],
};
