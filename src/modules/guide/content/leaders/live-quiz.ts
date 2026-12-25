import lobby from "../../images/leaders-live-quiz-lobby.webp";
import question from "../../images/leaders-live-quiz-question.webp";
import summary from "../../images/leaders-live-quiz-summary.webp";
import type { GuideSection } from "../../types";

export const liveQuiz: GuideSection = {
  id: "live-quiz",
  title: "Host a live quiz",
  emoji: "high-voltage",
  tone: "sun",
  summary: "Run a quiz the whole room plays together.",
  before: "The steps start in [My Hub](/hub), the page you see after you [sign in](/guide/visitors/join#sign-in). Its menu is on the left; on a phone or a small screen, it's behind the button at the top left.",
  tasks: [
    {
      id: "open-room",
      title: "Open a room for the quiz",
      intro: "In a live quiz, everyone gets the same question at the same time, and answers on their own device. You lead the quiz, so you don't play yourself.",
      steps: [
        "In My Hub, choose **Live Quiz** in the menu, then **Host a quiz**.",
        "Under **Choose a published quiz**, pick a quiz. Under **Time for each question**, choose how long people have to answer.",
        "Choose **Create a lobby**. Your room opens, with a PIN of six digits.",
        "Choose **Projector mode** before you show your screen to everyone. **Fullscreen** fills the whole screen.",
        "Ask everyone to open **Live Quiz** on their own device. They type the PIN under **Room PIN**, and choose **Join the quiz**.",
      ],
      picture: { image: lobby, alt: "The room on the projector: a large PIN with six digits, the line 2 players have joined, and the buttons Exit projector and Fullscreen." },
      result: "The screen counts how many players have joined.",
      notes: [
        "Players have to be signed in. Tell them before the meeting, so that nobody has to look for a password.",
        "Nobody gets a notification about your room. Say when and where you play.",
        "Up to 100 people can join one room.",
        "Would you like to ask your own questions? [Build a quiz](/guide/leaders/courses#quiz) first.",
      ],
      links: [{ label: "Host a quiz", href: "/live/host" }],
      keywords: "game pin lobby start host projector play together",
    },
    {
      id: "run-quiz",
      title: "Run the quiz",
      steps: [
        "Has everyone joined? Choose **Start quiz**.",
        "Read the question aloud. Everyone answers on their own device. The line below the answers says how many people are done.",
        "When everyone has answered or the time is up, choose **Reveal answer**. Talk about the explanation together.",
        "Choose **Next question**, and go on in the same way.",
        "After the last question, choose **Finish & show results**.",
      ],
      picture: { image: question, alt: "A question on the projector with four answers and the time that is left. Below it, the line 2 of 2 answers received, and the button Reveal answer." },
      result: "Every member who answered at least one question gets XP, not only the winners. The podium shows the best three of those who [chose to be on leaderboards](/guide/students/account#leaderboards).",
      notes: [
        "That choice is off at first, so the podium can stay empty. Before you start, tell your players that they can turn on **Show me on club leaderboards** in their **Settings**.",
        "After the start, nobody new can join. Players who lose the connection open **Live Quiz** again, and find the room under **Your rooms**.",
        "Take your time between two questions. The clock only runs while a question is open.",
        "Do you have to stop early? **Close room** ends the quiz for everyone. Then nobody gets XP.",
        "Guests can play, too. They don't get XP, and they're never on the podium.",
      ],
      links: [{ label: "Live Quiz", href: "/live" }],
      keywords: "reveal answer next question timer finish podium results points close",
    },
    {
      id: "look-back",
      title: "See how each player did",
      intro: "Only you can see this. The projector never shows who answered what.",
      steps: [
        "Stop showing your screen to the others. Then choose **Exit projector**.",
        "Open **Private host summary**. For each player, you see how many questions they answered, and how many were correct.",
      ],
      picture: { image: summary, alt: "The private host summary, with the number of correct answers, all answers, and points for two players." },
      notes: [
        "Keep it to yourself. Players only see their own results.",
        "You can come back later. Choose **Live Quiz** in the menu, and open the room under **Your rooms**.",
      ],
      links: [{ label: "Live Quiz", href: "/live" }],
      keywords: "score results private who summary players points help",
    },
  ],
};
