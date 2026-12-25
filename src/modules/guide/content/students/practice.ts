import daily from "../../images/students-practice-daily.webp";
import explained from "../../images/students-practice-explained.webp";
import live from "../../images/students-practice-live.webp";
import type { GuideSection } from "../../types";

export const practice: GuideSection = {
  id: "practice",
  title: "Practice and live quizzes",
  emoji: "brain",
  tone: "sun",
  summary: "Short quizzes, a daily challenge, and quizzes you play together.",
  tasks: [
    {
      id: "take-quiz",
      title: "Take a practice quiz",
      intro: "Practice quizzes are private and have no timer. They explain every answer, so you also learn from the wrong ones.",
      steps: [
        "Choose **Practice** in the menu, and open a quiz under **Find your next question**.",
        "Choose **Start practice**.",
        "Answer the question and choose **Check my answer**.",
        "Read the explanation, then choose **Next question**.",
        "After the last question, choose **See my results**.",
      ],
      picture: { image: explained, alt: "A quiz question with a checked answer, the explanation below it, and the button Next question." },
      result: "You see how many answers were right. Under **What you learned** you can read all the questions again, with your answers and the explanations.",
      notes: [
        "Do you want to see only one topic? Choose it in the list that says **All topics**, then choose **Find quizzes**.",
        "You can stop at any time. If you choose **Start practice** again on the same day, you go on where you left off. On a later day, you start from the beginning.",
        "You can't change an answer after you check it. To try again, start the quiz once more when you've finished it.",
        "Nobody else can open your answers or your results.",
      ],
      links: [{ label: "Practice", href: "/practice" }],
      keywords: "test questions exercise resume continue score",
    },
    {
      id: "daily-challenge",
      title: "Do the daily challenge",
      intro: "Every day there is one quiz that is the same for the whole club. If you finish it on that day, you earn extra points (XP).",
      steps: [
        "Choose **Today's challenge** on **My Hub**. It's also on the **Practice** page, above the quizzes.",
        "Choose **Take today's challenge**.",
        "Answer the questions as in any other quiz. After the last one, choose **See my results**.",
      ],
      picture: { image: daily, alt: "The Daily challenge on My Hub: the quiz of the day with the button Today's challenge." },
      result: "Your results say **Completed** under **Today's challenge**. A new one arrives tomorrow.",
      notes: [
        "The day ends at midnight, Pacific time. A challenge you finish later still counts as practice, but without the extra points.",
        "Seven finished challenges earn you the badge **Challenge Accepted**.",
      ],
      links: [{ label: "Today's challenge", href: "/practice/daily" }],
      keywords: "every day streak bonus xp",
    },
    {
      id: "look-back",
      title: "Look back at earlier quizzes",
      steps: [
        "Choose **Practice** in the menu, then **My history**.",
        "Open a quiz in the list. The newest one is at the top.",
        "Read your answers and the explanations under **What you learned**.",
      ],
      notes: ["The list shows the quizzes you finished. One that you stopped in the middle isn't in it."],
      links: [{ label: "My history", href: "/practice/history" }],
      keywords: "results review old answers past",
    },
    {
      id: "live-quiz",
      title: "Play in a live quiz",
      intro: "In a class or at a meeting, a leader can host a quiz that everybody plays at the same time, each on their own phone or computer.",
      steps: [
        "Choose **Live Quiz** in the menu. On a phone or a small screen, the button at the top left opens the menu.",
        "Type the six numbers from the host's screen under **Room PIN**, and choose **Join the quiz**.",
        "Stay on this page. The first question appears by itself when the host starts.",
        "Choose your answer, then **Lock in answer**, before the time is up.",
        "Wait for the host to show the answer. You see whether you were right, and why. The next question appears by itself.",
      ],
      picture: { image: live, phone: true, alt: "A question of a live quiz on a phone, with the seconds that are left, a chosen answer, and the button Lock in answer." },
      result: "After the last question you see your points under **Your private progress**.",
      notes: [
        "Join before the host starts. After that, nobody new can get in.",
        "Did you lose the connection or close the page? Open **Live Quiz** again and choose the quiz under **Your rooms**. Your answers are saved.",
        "A right answer earns 500 to 1,000 points: the faster, the more. You can't change it after you lock it in.",
        "Only you and the host see your points. The podium at the end shows the best three of those who turned on **Show me on club leaderboards** in **Settings**.",
      ],
      links: [{ label: "Live Quiz", href: "/live" }],
      keywords: "game pin code join room together meeting host points",
    },
  ],
};
