import { CLUB } from "@/config/club";
import decide from "../../images/leaders-moderation-decide.webp";
import hide from "../../images/leaders-moderation-hide.webp";
import report from "../../images/leaders-moderation-report.webp";
import type { GuideSection } from "../../types";

export const moderation: GuideSection = {
  id: "moderation",
  title: "Moderation and reports",
  emoji: "shield",
  tone: "leaf",
  summary: "Approve posts, handle reports, and know when to get the advisor.",
  tasks: [
    {
      id: "approve",
      title: "Approve a post, or turn it down",
      intro: `What members post usually waits until a student leader or ${CLUB.advisor.name} has read it. Look here every day or two, because you don't get a notification for each post.`,
      steps: [
        "Open the **Admin console** and choose **Moderation**. The post that has waited longest is at the top.",
        "Read all of it. A long post is folded: choose **Read all of it before you decide**.",
        "A red label, such as **Phone number**, means the automatic check noticed something. It can be wrong, so look for yourself.",
        "Is the post kind, on topic, and free of personal details? Choose **Approve**.",
        "If not, choose **Don't approve**, write a short **Note**, and choose **Don't approve** again.",
      ],
      picture: { image: decide, alt: "Two posts waiting for review: a long one with the button Approve, and one with the label Phone number and the button Don't approve." },
      result: "An approved post is live, and its author gets a notification. After **Don't approve**, the author is told privately and can change the post. Then it waits here again.",
      notes: [
        "Your note is only for the records. The author never sees it, so tell them in person what to change.",
        "**Hide** keeps a post from members without telling the author. **Don't approve** is fairer when they can fix it.",
        "**View in context** opens the page the post belongs to, for example the discussion around a reply.",
        "Blog posts aren't here. They have [a review of their own](/guide/leaders/blog).",
      ],
      links: [{ label: "Moderation", href: "/admin/moderation" }, { label: "Community guidelines", href: "/guidelines" }],
      keywords: "queue review pending waiting reject decline moderate",
    },
    {
      id: "report",
      title: "Handle a report",
      intro: "Members report what worries them. You get a notification when a new report arrives.",
      steps: [
        "Open the **Admin console** and choose **Reports**.",
        "Read the reason, and the post under **Reported content**. **View in context** shows what was said around it.",
        "Does it break the community guidelines? Choose **Hide content**, then **Hide & resolve**.",
        "Did you settle it another way, for example by talking with the author? Choose **Mark resolved**, then **Mark resolved** again.",
        "Is the post fine? Choose **Dismiss**, then **Dismiss report**. It stays up.",
      ],
      picture: { image: report, alt: "A report with its reason, the reported reply, and the buttons Hide content, Mark resolved, and Dismiss." },
      result: "The report moves to **Resolved** or **Dismissed**, with your name and your note.",
      notes: [
        "Reports are confidential. You don't see who sent one, and that person isn't told what you decided. Don't try to find out.",
        "If the author changed or deleted the post after the report, the card still shows what it said.",
        `No report behind a notification? Then another leader or ${CLUB.advisor.name} is already taking care of it.`,
        `Is someone in danger? Don't close the report. [Get ${CLUB.advisor.name} at once](/guide/leaders/moderation#urgent).`,
      ],
      links: [{ label: "Reports", href: "/admin/reports" }],
      keywords: "bullying unkind flag complaint resolve dismiss",
    },
    {
      id: "hide",
      title: "Hide something right on its page",
      intro: "When you see something in the forum that shouldn't be there, you don't have to wait for a report.",
      steps: [
        "Under the discussion or reply, choose the button with three dots.",
        "Under **Moderation**, choose **Hide from members**.",
        "Write a **Note for moderators**, then choose **Hide discussion** or **Hide reply**.",
      ],
      picture: { image: hide, alt: "A reply in the forum with its menu open, and Hide from members at the bottom of it." },
      result: "The post gets the label **Hidden**. Only its author and moderators can still see it.",
      notes: [
        "Changed your mind? Choose **Restore for members** in the same menu.",
        "In **Q&A**, choose **Hide** under the question or answer. **Restore** brings it back.",
        "**Lock replies** in the menu of a discussion stops new replies, and everyone can still read it. That often helps when people get upset.",
      ],
      links: [{ label: "Forum", href: "/forum" }, { label: "Q&A", href: "/qa" }],
      keywords: "delete remove take down lock pin restore unhide",
    },
    {
      id: "fair",
      title: "Stay fair and keep it private",
      intro: `Some things are never yours to decide, even when you see them on a list. Another leader or ${CLUB.advisor.name} takes care of them:

- your own posts
- feedback on your own speeches and drafts
- reports about you, or about something you wrote`,
      notes: [
        "Judge the post, not the person. Would you decide the same if your best friend had written it?",
        "Keep what you read to yourself: posts that were turned down, private speech logs, and who was reported.",
        `Not sure? Leave it waiting and ask another leader or ${CLUB.advisor.name}.`,
        `Every decision is saved with your name and your note. ${CLUB.advisor.name} can look it up.`,
      ],
      keywords: "own posts conflict confidential privacy rules audit",
    },
    {
      id: "urgent",
      title: `Get ${CLUB.advisor.name} at once`,
      intro: `Some things are too big for a student. Tell ${CLUB.advisor.name} in person right away, or another adult at school if she isn't there, when:

- someone writes about hurting themselves or others
- someone is being hurt or threatened
- a stranger asks a student for photos, an address, or a meeting
- bullying doesn't stop, or a report is about an adult

In an emergency, call 911 first.`,
      notes: [
        "Others shouldn't see the post? [Hide it on its page](/guide/leaders/moderation#hide), and leave its report open so that she can read everything.",
        "You don't have to be sure. Asking an adult is never wrong.",
      ],
      links: [{ label: "Community guidelines", href: "/guidelines" }],
      keywords: "emergency danger self-harm threat safety help adult",
    },
  ],
};
