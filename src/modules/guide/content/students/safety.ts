import { CLUB } from "@/config/club";
import profile from "../../images/students-safety-profile.webp";
import report from "../../images/students-safety-report.webp";
import type { GuideSection } from "../../types";

export const safety: GuideSection = {
  id: "safety",
  title: "Stay safe and kind",
  emoji: "shield",
  tone: "teal",
  summary: "What to keep private, why posts wait for approval, and how to report something.",
  tasks: [
    {
      id: "private",
      title: "Keep private things out of your posts",
      intro: "Everyone who signs in can read what you post, also parents with a guest account. So leave out what a stranger shouldn't know.",
      steps: [
        "Read your text once more before you post it. In the forum and in Q&A, **Preview** shows how it will look.",
        "Take out what tells others who you are or where to find you: your last name, address, phone number, email address, and your names in other apps.",
        "Take out the same things about other people. Don't write where someone will be, and when.",
        "Did you post it already? Open your post, choose the button with three dots, then **Edit discussion** or **Edit reply**. In **Q&A**, choose **Edit**. Take it out and save.",
      ],
      notes: [
        "If the site notices something like a phone number, your post waits, and you read **Our safety filter noticed**. It doesn't notice everything, so check your text yourself, too.",
        "Never share your password or an invite code, not even with friends.",
        "There are no private messages here. Does someone ask you to write to them in another app? You can say no. Then tell an adult you trust.",
      ],
      links: [{ label: "Community guidelines", href: "/guidelines" }],
      keywords: "personal information privacy address phone email photo password stranger",
    },
    {
      id: "visible",
      title: "See what others can see about you",
      steps: [
        "Choose your avatar at the top right, then **My profile**.",
        "Everyone who signs in can see your display name, username, avatar, role, grade, the month you joined, and your badges.",
        `**Progress** below your badges is private. Only you and ${CLUB.advisor.name} can see it.`,
        "Do you want to change your name or your avatar? Choose **Edit profile**.",
      ],
      picture: { image: profile, alt: "A student's own profile, with the name, the grade, and the badges that others see, and the private part Progress below them." },
      notes: [
        "People without an account can't open your profile. They only see your display name if you write for the [club blog](/guide/students/blog).",
        "Your practice scores are only for you. In a live quiz, the host sees your result, too.",
        `${CLUB.advisor.name} sees totals, such as how many lessons you finished. She and the student leaders see which meetings you came to, and the teachers of a class see your work for that class. Classmates never see any of it.`,
        "Leaderboards show your name only if you [turn that on](/guide/students/account#leaderboards).",
      ],
      links: [{ label: "Privacy notice", href: "/privacy" }],
      keywords: "who can see my posts profile privacy classmates parents grades scores",
    },
    {
      id: "approval",
      title: "Find out why your post is waiting",
      intro: `Usually a student leader or ${CLUB.advisor.name} reads a new post before others can see it. This happens with almost every post, and it doesn't mean that you did something wrong.`,
      steps: [
        "Open what you posted. In **Q&A**, your questions are under **Mine**. In the **Forum**, open the category and choose **Started by me**. For a reply or an answer, open the discussion or the question it belongs to.",
        `**Awaiting approval** means that only you and the moderators can read it for now. Moderators are the student leaders and ${CLUB.advisor.name}.`,
        "You don't have to do anything. When it's approved, you find **Your post is live** behind the bell at the top.",
        "Do you find **Not approved** there instead? Choose it to open your post, change it, and save it. Then it's read again.",
      ],
      notes: [
        "Does it say **Hidden**? A moderator took it out of sight. Change it and save it, and it's read again.",
        `Don't you know what to change? Ask a student leader or ${CLUB.advisor.name}.`,
        "There is more about this in [Forum and Q&A](/guide/students/discussions#approval), in [Resources](/guide/students/resources), and in [Blog](/guide/students/blog).",
      ],
      links: [{ label: "Notifications", href: "/hub/notifications" }],
      keywords: "pending moderation moderator not showing invisible rejected hidden",
    },
    {
      id: "report",
      title: "Report something that isn't okay",
      intro: "Is a post unkind? Does it worry you, or give away something private? You can report it, also when you aren't sure.",
      steps: [
        "Choose **Report** below the post. Below a reply, it's the small flag.",
        "Under **What's wrong?**, choose what fits best.",
        "If you like, say more under **Details**.",
        "Choose **Send report**.",
      ],
      picture: { image: report, phone: true, alt: "The window Report this reply, with five reasons to choose from, the box Details, and the button Send report." },
      result: `You see **Thanks for speaking up.** A student leader or ${CLUB.advisor.name} reads the report, and can hide the post.`,
      notes: [
        `The person who wrote it isn't told. Only ${CLUB.advisor.name} can see who sent a report, and student leaders don't see reports about their own posts.`,
        `You don't get an answer on the site. If it still bothers you, talk to ${CLUB.advisor.name}.`,
        "You can report what someone wrote, but not a person. Is it about a person? [Tell someone](/guide/students/safety#get-help).",
        "Is someone in danger? Don't wait for the site. Tell an adult right away, or call 911.",
      ],
      links: [{ label: "Community guidelines", href: "/guidelines" }],
      keywords: "flag bully bullying unkind mean unsafe complain harassment spam",
    },
    {
      id: "get-help",
      title: "Tell someone when something worries you",
      intro: `You don't have to sort it out alone, and you don't need proof. Talk to an adult you trust: a parent, a teacher, your school counselor, or ${CLUB.advisor.name}.`,
      notes: [
        "Is someone in danger right now? Call 911 first. Nobody watches the site around the clock.",
        "Did it happen on this site? [Report it](/guide/students/safety#report) as well. The moderators can still read it when the writer changes or deletes it.",
        "Did you write something that you're sorry about now? That happens. You can [change or delete it](/guide/students/discussions#edit-delete).",
      ],
      links: [{ label: "Community guidelines", href: "/guidelines" }],
      keywords: "help worried scared sad trouble emergency danger adult talk",
    },
  ],
};
