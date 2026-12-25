import { CLUB } from "@/config/club";
import question from "../../images/visitors-guest-account-question.webp";
import screen from "../../images/visitors-guest-account-screen.webp";
import type { GuideSection } from "../../types";

export const guestAccount: GuideSection = {
  id: "guest-account",
  title: "With a guest account",
  emoji: "waving-hand",
  tone: "sun",
  summary: "What parents and guest speakers can do after signing in.",
  before: "Once you have your account, the steps start in **My Hub**, the page you see after you [sign in](/guide/visitors/join#sign-in). From this guide, **Open My Hub** takes you there. The menu is on the left; on a phone, it's behind the button at the top left.",
  tasks: [
    {
      id: "get-account",
      title: "Get a guest account",
      intro: "You don't need an account to see courses, events, and news. A guest account is for parents and guest speakers who want to see what members see, take whole courses, or play along in a live quiz.",
      steps: [
        `Ask ${CLUB.advisor.name} for a guest code.`,
        "Choose **Join** in the menu, type the code under **Have a code?**, and choose **Continue**.",
        "Fill in the form. [Create your account](/guide/visitors/join#create-account) explains every field. As your **Grade**, choose **Adult / alumni**. Then choose **Join Civic Voices**.",
      ],
      result: "A short welcome opens, and then **My Hub**. Further down on the page, it says **You're exploring as a guest**.",
      notes: [
        "Guests can take courses and quizzes, use the speech timer, read announcements, events, the library, the forum, and Q&A, and send feedback about the site.",
        "Guests can't join classes, sign up for events, post, or earn badges. The pages say so where it matters.",
        "You don't see anyone's class work or scores. The only exception is the podium after a live quiz, for members who agreed to be on it. On a member's profile, you see the name, the school grade, and the badges.",
      ],
      links: [{ label: "Join", href: "/join" }],
      keywords: "parent speaker visitor invite code limits allowed",
    },
    {
      id: "find-your-way",
      title: "Find your way after signing in",
      steps: [
        "Start at **My Hub**. It shows the next meeting, announcements, and what's coming up.",
        "Use the menu on the left to go anywhere: **Courses** and **Practice** for learning, **Announcements**, **Calendar**, and **Events** for club life.",
        "Choose **Search** at the top to find a course, an event, or a discussion. On a phone, it's the magnifying glass.",
        "Choose your avatar at the top right. There you find **Settings**, where you can change your display name or password, and **Sign out**.",
      ],
      picture: { image: screen, alt: "My Hub for a guest, with the menu on the left, Search at the top, and the avatar at the top right." },
      notes: [
        "On a phone, the menu opens with the button at the top left.",
        "Are you unsure on a page? **How to use this page** at the bottom leads back here.",
      ],
      links: [{ label: "My Hub", href: "/hub" }],
      keywords: "navigation menu home settings start",
    },
    {
      id: "live-quiz",
      title: "Play in a live quiz",
      intro: "At a meeting or in a class, everyone answers the same questions at the same time, each on their own phone or computer.",
      steps: [
        "Choose **Live Quiz** in the menu.",
        "Type the six numbers from the host's screen under **Room PIN** and choose **Join the quiz**.",
        "Wait. The first question appears by itself when the host starts.",
        "Choose your answer, then **Lock in answer**, before the time is up.",
        "Read the explanation when the host shows the answer. The next question comes by itself.",
      ],
      picture: { image: question, phone: true, alt: "A question of a live quiz on a phone, with four answers, the seconds that are left, and the button Lock in answer." },
      result: "At the end you see how many answers you had right.",
      notes: [
        "Join before the quiz starts. Nobody can join later.",
        "Only you and the host see your results. Guests don't earn badges, and their names don't appear among the best three.",
        "Did you lose the connection? Type the same PIN again. Your answers are still there.",
      ],
      links: [{ label: "Live Quiz", href: "/live" }],
      keywords: "game pin kahoot join room play",
    },
    {
      id: "feedback",
      title: "Send feedback about the site",
      steps: [
        "Choose **Feedback** at the top of **My Hub**, or of any page in its menu. On a phone, it's the speech bubble with a heart.",
        "Choose what it is about, such as **An idea** or **Something's broken**.",
        "Write what you noticed under **Tell us more**.",
        "Choose **Send feedback**.",
      ],
      result: "You see **Thank you!** and the number of your message. The bell at the top tells you when someone has answered.",
      notes: [
        "Your messages and the answers are under **Feedback** in the menu.",
        `Only you, ${CLUB.advisor.name}, and the AI assistant that helps build the site can read them. The assistant never gets your name.`,
        "Is it about a post that worries you? Choose **Report** next to the post instead.",
      ],
      links: [{ label: "Feedback", href: "/feedback" }],
      keywords: "bug idea problem suggestion contact",
    },
  ],
};
