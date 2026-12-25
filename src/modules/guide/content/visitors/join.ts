import { CLUB } from "@/config/club";
import code from "../../images/visitors-join-code.webp";
import form from "../../images/visitors-join-form.webp";
import newPassword from "../../images/visitors-join-new-password.webp";
import type { GuideSection } from "../../types";

export const join: GuideSection = {
  id: "join",
  title: "Join the club",
  emoji: "ticket",
  tone: "coral",
  summary: "Get an invite code, create your account, and sign in.",
  tasks: [
    {
      id: "invite",
      title: "Get an invite code",
      intro: `Every account starts with an invite code, and only ${CLUB.advisor.name}, the club's advisor, can make one.`,
      steps: [
        `Talk to ${CLUB.advisor.name} at school. You can also choose **Join** in the menu, and then **Email ${CLUB.advisor.name}**.`,
        "She gives you a code that looks like CIVIC-XXXX-XXXX. It can also be a link, or a card with a QR code.",
        "On the **Join** page, type the code under **Have a code?** and choose **Continue**. On a phone, it's quicker to choose **I have a code** at the top. A link or a QR code does this for you.",
      ],
      picture: { image: code, alt: "The Join page, with the link to email the advisor under the first step, and the box Have a code? with a code typed in on the right." },
      result: "The page **Create your account** opens. If your code isn't there yet, type it under **Invite code**.",
      notes: [
        `Does nothing happen when you choose **Email ${CLUB.advisor.name}**? Write to ${CLUB.advisor.email} from your own email.`,
        `The club is for students in grades ${CLUB.grades.min} to ${CLUB.grades.max} at ${CLUB.school}. Parents and guest speakers can ask for a [guest account](/guide/visitors/guest-account).`,
        "The code decides what kind of account you get: student, student leader, graduate, or guest.",
        "Keep your code to yourself. It works for a set number of people, and usually for a limited time.",
        "Does the page say **New sign-ups are paused right now** or **Sign-ups are paused**? Keep your code, and use it when sign-ups are open again.",
      ],
      links: [{ label: "Join", href: "/join" }],
      keywords: "membership register how to join qr card",
    },
    {
      id: "create-account",
      title: "Create your account",
      intro: "You need your invite code and a few minutes. Nobody asks for an email address or a photo.",
      steps: [
        "Type your **Invite code**, if it isn't there yet. Small letters and missing dashes are fine.",
        "Type your **Display name**: your first name and the first letter of your last name. Everyone in the club sees it.",
        "Choose a **Username** with 3 to 20 small letters, numbers, or underscores. You sign in with it.",
        "Choose a **Password** with at least 8 characters. Three or four words in a row make a good one.",
        "Choose your **Grade** and answer **Are you 13 or older?** Adults and graduates choose **Adult / alumni**, and then there's no question about the age.",
        "Read the community guidelines and the privacy notice, tick the box, and choose **Join Civic Voices**.",
      ],
      picture: { image: form, phone: true, alt: "The form Create your account on a phone, filled in from the invite code to the button Join Civic Voices." },
      result: "You're signed in, and a short welcome shows you what is where. [First steps](/guide/students/first-steps) helps you with the rest.",
      notes: [
        "You can't change your username later, and other members can see it. So leave out your last name.",
        "You can change your display name and pick an avatar whenever you like.",
        "Is something missing or not possible? The page says so next to the field. The rest of what you typed stays.",
        "Are you 12 or younger? Read [what is different for you](/guide/visitors/join#under-13).",
      ],
      links: [{ label: "Create your account", href: "/signup" }],
      keywords: "sign up register username password age avatar",
    },
    {
      id: "sign-in",
      title: "Sign in",
      steps: [
        "Choose **Member sign in** at the top right. On a phone, it's at the bottom of the menu.",
        "Type your **Username** and your **Password**. Choose the eye to see what you typed.",
        "Choose **Sign in**.",
      ],
      result: "**My Hub** opens, or the page you wanted to see before you signed in.",
      notes: [
        "Capital letters don't matter in your username. In your password, they do.",
        "You stay signed in until you haven't visited for 30 days. On a shared computer, [sign out](/guide/students/account#sign-out) when you're done.",
        "After 10 wrong passwords, you have to wait up to 10 minutes.",
        `Does it say **This account is paused**? Talk to ${CLUB.advisor.name}.`,
      ],
      links: [{ label: "Member sign in", href: "/login" }],
      keywords: "log in login password username paused",
    },
    {
      id: "forgot-password",
      title: "Get back in when you forgot your password",
      intro: `The club doesn't have your email address, so there is no reset link. ${CLUB.advisor.name} gives you a temporary password instead.`,
      steps: [
        `Ask ${CLUB.advisor.name} to reset your password. She gives you a temporary one in person.`,
        "Choose **Member sign in**, and sign in with your username and the temporary password.",
        "Type the temporary password once more under **Temporary password**.",
        "Type a password of your own under **New password**, and once more under **Type it again**.",
        "Choose **Save new password**.",
      ],
      picture: { image: newPassword, phone: true, alt: "The page Choose a new password, with the temporary password, the new password typed twice, and the button Save new password." },
      result: "My Hub opens. From now on, sign in with your new password.",
      notes: [
        `Did you forget your username, too? ${CLUB.advisor.name} can look it up.`,
        "The reset signs you out on all your devices.",
      ],
      links: [{ label: "Member sign in", href: "/login" }],
      keywords: "reset lost temporary password locked out",
    },
    {
      id: "under-13",
      title: "Join when you're under 13",
      intro: "You can join and start learning right away. Before you can post, a parent or guardian has to say yes.",
      steps: [
        "When you create your account, choose **No, I'm 12 or younger**.",
        "Open **My Hub** and read **Almost ready to post**. It shows what you can do already, and what comes later.",
        `Ask a parent or guardian to write to ${CLUB.advisor.name} that they agree, in an email or on a signed note. [The part for families](/guide/visitors/families#permission) shows them how.`,
        "Look at the bell at the top now and then. **You're all set to post!** means that it's done.",
      ],
      result: "Now you can post in the forum and Q&A, turn in class work, write for the blog, and send feedback.",
      notes: [
        "Until then, you can read everything, take courses and quizzes, join classes, and sign up for meetings and events.",
        `Did you choose the wrong age by mistake? Tell ${CLUB.advisor.name}. She can correct whether you need permission.`,
      ],
      links: [{ label: "My Hub", href: "/hub" }],
      keywords: "age consent parent permission twelve 12 can't post",
    },
  ],
};
