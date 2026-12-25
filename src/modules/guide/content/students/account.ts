import { CLUB } from "@/config/club";
import feedback from "../../images/students-account-feedback.webp";
import menu from "../../images/students-account-menu.webp";
import message from "../../images/students-account-message.webp";
import progress from "../../images/students-account-progress.webp";
import type { GuideSection } from "../../types";

export const account: GuideSection = {
  id: "account",
  title: "Your account and progress",
  emoji: "gear",
  tone: "ink",
  summary: "Settings, password, badges, and what to do when something goes wrong.",
  under13: "send feedback",
  tasks: [
    {
      id: "password",
      title: "Change your password",
      steps: [
        "Choose your avatar at the top right, then **Settings**.",
        "Scroll down to **Password** and choose **Change password**.",
        "Type the password you have now under **Current password**.",
        "Type a new one under **New password**, and once more under **Type it again**. It needs at least 8 characters.",
        "Choose **Save new password**.",
      ],
      result: "**My Hub** opens and says that your password was updated. You stay signed in here, and you're signed out on all your other devices.",
      notes: [
        "Three or four words in a row make a good password. Don't use one that you have somewhere else.",
        "Keep it to yourself, even from friends.",
        `Did you forget the password you have now? [${CLUB.advisor.name} can help](/guide/visitors/join#forgot-password).`,
      ],
      links: [{ label: "Settings", href: "/hub/settings" }],
      keywords: "new password security login settings",
    },
    {
      id: "progress",
      title: "See your level, XP, and badges",
      intro: "XP are points for learning and taking part. They move you up to the next level. Badges are for special moments, like your first lesson.",
      steps: [
        "Choose **Achievements** in the menu.",
        "At the top, you see your level and how much XP you still need for the next one.",
        "Look at **Badge collection**. A lock means that you don't have the badge yet. The words below its name tell you how to get it.",
        "Scroll down to **Ways to earn XP** to see what counts, and how much.",
        "**Your XP history** at the bottom shows what you got XP for, and when.",
      ],
      picture: { image: progress, alt: "The Achievements page with the level and the XP at the top, and below it one earned badge and three locked ones." },
      notes: [
        `Your level and XP are only for you and ${CLUB.advisor.name}. Your badges are on your profile, where everyone who signs in can see them.`,
        "The streak counts the weeks in a row when you did something on the site. One quiet week doesn't end it.",
        "Most things count up to a limit each day. You never lose XP or badges.",
      ],
      links: [{ label: "Achievements", href: "/hub/achievements" }],
      keywords: "points streak rewards trophy rank xp",
    },
    {
      id: "leaderboards",
      title: "Choose whether your name is on leaderboards",
      intro: "After a live quiz, everyone in the room sees a podium with the best three of the players who agreed to that. You're only on it if you want to be.",
      steps: [
        "Choose your avatar at the top right, then **Settings**.",
        "Under **Privacy**, turn on **Show me on club leaderboards**. It's saved right away.",
        "Do you want to be hidden again? Turn it off the same way.",
      ],
      notes: [
        "It's off until you turn it on.",
        "When it's on and you're on the podium, the others see your display name, your username, and your points.",
        "Everything else stays private either way: your lessons, your practice scores, and your level.",
      ],
      links: [{ label: "Settings", href: "/hub/settings" }],
      keywords: "privacy ranking podium classmates see progress hide name",
    },
    {
      id: "feedback",
      title: "Send feedback and follow the answer",
      intro: "Is something broken, or do you have an idea for the site? Tell us. Every message gets read.",
      steps: [
        "Choose **Feedback** at the top of the page it's about. On a phone, it's the speech bubble with a heart.",
        "Choose what it is, such as **Something's broken** or **An idea**.",
        "Write under **Tell us more**. If something is broken, say what you did and what happened then.",
        "Choose **Send feedback**.",
        "Later, choose **Feedback** in the menu and open your message to read the answer. **Where it's at** shows how far we are.",
        "Do you want to add something? Type it under **Add a follow-up** and choose **Send**.",
      ],
      picture: { image: feedback, alt: "A message about the site with an answer from the club team, Where it's at on the right, and the box Add a follow-up at the bottom." },
      result: "The bell at the top tells you when someone has answered.",
      notes: [
        `Only you, ${CLUB.advisor.name}, and the AI assistant that helps build the site can read it. The assistant never gets your name, and its answers are marked **AI**.`,
        "This guide and the public pages don't have the button. Go to **My Hub** for it, and write which page you mean.",
        "**What's new** on the **Feedback** page tells you what has changed on the site.",
        "Is it about a post that worries you? [Report it](/guide/students/safety#report) instead.",
      ],
      links: [{ label: "Feedback", href: "/feedback" }],
      keywords: "bug idea problem suggestion contact broken",
    },
    {
      id: "errors",
      title: "Try again when something didn't go through",
      intro: "Sometimes the site can't send or save what you did, for example when the Wi-Fi is gone. Then a message tells you why.",
      steps: [
        "Read the message and keep the page open. What you typed is still there.",
        "Does it say **Check your connection**? Choose the button again when you're back online.",
        "Does it say **You're signed out**? Open the site in another tab and sign in. Then go back to the first tab and choose the button again.",
        "Does it say **The site was updated**? Copy what you typed, reload the page, and paste it.",
        "Does it still not work? Choose **Feedback** at the top, and tell us what you did and what the message said.",
      ],
      picture: { image: message, alt: "A reply that couldn't be sent: the message at the top, the text still in the box, and the button Post reply." },
      notes: ["Some messages ask you to wait, for example after many tries in a row. The site isn't broken then. Try again when the time is up."],
      links: [{ label: "Feedback", href: "/feedback" }],
      keywords: "error offline wifi connection lost signed out reload not saved problem",
    },
    {
      id: "sign-out",
      title: "Sign out on a shared computer",
      intro: "Closing the page isn't enough on a computer that others use, too. The next person could open your account.",
      steps: [
        "Choose your avatar at the top right.",
        "Choose **Sign out**.",
        "Look at the top right. When it says **Member sign in**, you're signed out. On a phone, open the menu and look at the bottom.",
      ],
      picture: { image: menu, alt: "The menu that opens from the avatar, with My profile, Settings, Help, Appearance, and Sign out at the bottom." },
      notes: [
        "Does the browser offer to save your password? Say no on a computer that isn't yours.",
        "Did you forget to sign out somewhere? [Change your password](/guide/students/account#password). That signs you out on all other devices.",
        "On your own phone or computer you can stay signed in.",
      ],
      keywords: "log out logout school library computer leave",
    },
  ],
};
