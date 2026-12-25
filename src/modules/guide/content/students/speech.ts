import { CLUB } from "@/config/club";
import draw from "../../images/students-speech-draw.webp";
import invite from "../../images/students-speech-invite.webp";
import log from "../../images/students-speech-log.webp";
import timer from "../../images/students-speech-timer.webp";
import type { GuideSection } from "../../types";

export const speech: GuideSection = {
  id: "speech",
  title: "Speech Studio",
  emoji: "microphone",
  tone: "coral",
  summary: "Draw a topic, time yourself, keep a log, and get feedback.",
  under13: "log speeches, and ask for and give feedback",
  tasks: [
    {
      id: "draw-topic",
      title: "Draw a topic to talk about",
      intro: "Table Topics are surprise questions. You get one, think for a moment, and speak about it for one or two minutes.",
      steps: [
        "Choose **Speech Studio** in the menu, then **Table Topics**.",
        "Choose a kind of topic under **Choose a category** and how hard it should be under **Choose your stretch**, or leave both as they are.",
        "Choose **Draw a prompt**. If you don't like the question, choose **Draw another**.",
        "Choose **Try it with the timer** to speak about it with the timing lights.",
      ],
      picture: { image: draw, alt: "The tab Table Topics, the lists for category and level, a drawn question in large letters, and the buttons Draw another and Try it with the timer." },
      notes: [
        "You don't have to answer. Skip a question, or make up an example if you don't want to talk about yourself.",
        "No question comes twice until you choose **Reset deck** or leave the page.",
      ],
      links: [{ label: "Table Topics", href: "/speech/topics" }],
      keywords: "table topics impromptu random question prompt card practice speaking",
    },
    {
      id: "time-speech",
      title: "Time a speech with the lights",
      intro: "The lights tell you how long you've been speaking, so you don't have to look at the clock.",
      steps: [
        "Choose **Speech Studio** in the menu, then **Timing lights**.",
        "Choose what you practice under **Speech type**. Below the clock you see when each light comes on.",
        "Choose **Start speaking**, and begin.",
        "Watch the light. **Green** means you have spoken long enough, **Yellow** means it's time to come to your end, and **Red** means finish now.",
        "Choose **Pause** when you're done.",
      ],
      picture: { image: timer, alt: "The tab Timing lights with the timer at 48 seconds and the yellow light, the times for green, yellow, and red below it, and the button Pause." },
      result: "The clock shows how long you spoke. Choose **Log this practice** to add it to your speech log. The type and the time are already filled in.",
      notes: [
        "Nothing is recorded.",
        "**Projector / fullscreen** makes the clock as big as the screen, so everyone in the room can see the lights. Some phones can't do that.",
        "Do you need other times? Choose **Custom Timing** under **Speech type**, type the seconds, and choose **Apply & reset**.",
        "You have 30 seconds after the red light to finish your sentence. **Grace ends** shows when they are over.",
      ],
      links: [{ label: "Timing lights", href: "/speech/timer" }],
      keywords: "timer clock stopwatch minutes green yellow red projector",
    },
    {
      id: "log-speech",
      title: "Keep a log of your speeches",
      intro: "The log is your private record of what you spoke about, how long it took, and what you want to try next.",
      steps: [
        "Choose **Speech Studio** in the menu, then **My speech log**.",
        "Choose **Log a speech**.",
        "Type a **Speech title**. Then choose the **Speech type** and the day you spoke.",
        "Type how long you spoke under **Duration in seconds**, such as 90 for one and a half minutes.",
        "Under **Your reflection · optional**, write what went well and what you want to do differently.",
        "Choose **Save private speech**.",
      ],
      picture: { image: log, alt: "The form for a new speech with its title, type, date, and duration, a reflection, and the button Save private speech." },
      result: `If your speech says **Awaiting approval**, a student leader or ${CLUB.advisor.name} reads it first. You get a notification when it's approved. Then it says **Approved**, and you can ask for feedback.`,
      notes: [
        `It always stays private. Only you, the people you invite, your student leaders, and ${CLUB.advisor.name} can open it.`,
        "You can change a speech with **Edit log**. It may have to be approved again.",
        "**Delete speech** at the bottom of its page deletes it, with all its feedback.",
      ],
      links: [{ label: "My speech log", href: "/speech/log" }],
      keywords: "record diary reflection practice progress edit delete",
    },
    {
      id: "ask-feedback",
      title: "Ask a classmate for feedback on a speech",
      intro: "There are no recordings on the website, so ask someone who heard you speak.",
      steps: [
        "Choose **Speech Studio** in the menu, then **My speech log**, and open your speech. It has to say **Approved**.",
        "Choose a person under **Choose who can read this log**. If the list is long, type a name into **Find a reviewer** first.",
        "Choose **Share this log & request feedback**.",
        "You get the notification **Kind feedback is ready** when you can read it. Open it, and go to **Feedback for your next step**.",
      ],
      picture: { image: invite, alt: "The part Choose your reviewers of a speech, with a person chosen from the list and the button Share this log & request feedback." },
      notes: [
        "The person you invite can read the title, the date, how long you spoke, and your reflection. Other members can't.",
        "You can invite up to five people to a speech. **Revoke** takes an invitation back. Feedback you already have stays.",
        "Feedback may have to be approved, too, before you can read it.",
      ],
      links: [{ label: "My speech log", href: "/speech/log" }],
      keywords: "reviewer invite share evaluation help revoke",
    },
    {
      id: "give-feedback",
      title: "Give a classmate feedback on a speech",
      intro: "If someone wants your feedback, you get the notification **A speaker invited your feedback**.",
      steps: [
        "Choose **Speech Studio** in the menu, then **Feedback requests**.",
        "Choose **Review this speech**, and read what the speaker wrote about it.",
        "Choose a level for each of the **Seven ways to grow**. **Compare all levels** tells you what they mean.",
        "Write what went well under **Glow · a specific strength**, one idea for next time under **Grow · one doable next step**, and something you remember under **A moment you noticed**.",
        "Choose **Send kind feedback**.",
      ],
      result: "Your feedback appears above the form. If it says **Awaiting approval**, the speaker can read it once it's approved.",
      notes: [
        `There is no total and no grade. Only the speaker, you, your student leaders, and ${CLUB.advisor.name} can read your feedback.`,
        "Write about the speech, not about the person. Each of the three texts needs at least 10 characters.",
        "You can change your feedback on the same page and choose **Save my feedback changes**, or choose **Delete my feedback**.",
      ],
      links: [{ label: "Feedback requests", href: "/speech/feedback" }],
      keywords: "review evaluate glow grow rubric criteria request invitation",
    },
  ],
};
