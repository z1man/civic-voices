import { CLUB } from "@/config/club";
import avatar from "../../images/students-first-steps-avatar.webp";
import phone from "../../images/students-first-steps-phone.webp";
import screen from "../../images/students-first-steps-screen.webp";
import search from "../../images/students-first-steps-search.webp";
import type { GuideSection } from "../../types";

export const firstSteps: GuideSection = {
  id: "first-steps",
  title: "First steps",
  emoji: "compass",
  tone: "teal",
  summary: "Get to know the site, set up your profile, and find anything in seconds.",
  under13: "post, ask in Q&A, and send feedback",
  tasks: [
    {
      id: "screen",
      title: "Get to know the screen",
      steps: [
        "The menu on the left takes you to every part of the site. It has four groups: **Home**, **Learn**, **Community**, and **Club**. **My Hub** is your start page.",
        "**Search** finds pages, lessons, events, discussions, and more.",
        "Next to it, the circle with a number is your level. Choose it to see your progress. Then come **Feedback**, for telling us about the site, and the bell with your notifications.",
        "Your avatar at the top right opens your account, with **My profile**, **Settings**, **Help**, and **Sign out**.",
      ],
      picture: { image: screen, alt: "My Hub with the menu on the left, and at the top Search, your level, Feedback, the bell, and your avatar." },
      notes: [
        "A small red number means that something is new: an announcement in the menu, or a notification at the bell.",
        "Is **Feedback** or **Blog Studio** missing? Then the site is still waiting for your parent's permission.",
        "Do you need more room? The button to the right of the menu makes the menu narrow.",
        "On a phone or a small screen, the menu is behind the button at the top left. [Here is how it looks](/guide/students/first-steps#phone).",
      ],
      links: [{ label: "My Hub", href: "/hub" }],
      keywords: "navigation menu sidebar layout start home where",
    },
    {
      id: "profile",
      title: "Set up your profile",
      steps: [
        "Choose your avatar at the top right, then **Settings**.",
        "Check your **Display name**. Your first name and the first letter of your last name are best.",
        "Under **Avatar**, choose a color and an animal. There are more animals when you scroll down in the box.",
        "Choose **Save profile**.",
      ],
      picture: { image: avatar, alt: "The avatar box in the settings, with eight colors and many animals, and the button Save profile." },
      result: "You see **Your profile is saved.** Your new look appears everywhere right away.",
      notes: [
        "Everyone who signs in can see your display name, username, avatar, role, grade, and badges. **View my profile** shows you your page.",
        `You can't change your username. If your grade is wrong, ask ${CLUB.advisor.name}.`,
      ],
      links: [{ label: "Settings", href: "/hub/settings" }],
      keywords: "change my name avatar picture photo animal color grade username",
    },
    {
      id: "search",
      title: "Find anything",
      steps: [
        "Press **Ctrl + K** on your keyboard (**⌘ K** on a Mac), or choose **Search** at the top. On a phone, it's the magnifying glass.",
        "Type at least two letters. The results appear while you type.",
        "Choose a result. With the keyboard, use the arrow keys and Enter.",
        "Is it not in the list? Scroll down and choose **See all results**. There you can look at one kind at a time, such as lessons.",
      ],
      picture: { image: search, alt: "The search window with the word speech typed in, and lessons, class materials, and library resources below it." },
      notes: [
        "You can also type what you want to do. \"Ask a\" finds **Ask a question**.",
        "You only find what you're allowed to open. Other members can't see what you searched for.",
      ],
      links: [{ label: "Search", href: "/search" }],
      keywords: "shortcut ctrl k command palette find look up",
    },
    {
      id: "phone",
      title: "Use the site on your phone",
      steps: [
        "Open the site in your phone's browser, and sign in.",
        "Choose the button at the top left to open the menu. Then choose where you want to go, such as **Calendar**.",
        "The small pictures at the top are, from left to right: search, your level, feedback, your notifications, and your account.",
        "Do you want the site on your home screen? On an iPhone, use Safari: choose the share button, a square with an arrow. Don't you see it? Choose the button with lines or three dots in the address bar first, then **Share**. Scroll down to **Add to Home Screen**, and choose **Add**.",
        "On an Android phone, use Chrome: choose the three dots, then **Install and create shortcut**, then **Install**. Some phones say **Install app** instead.",
      ],
      picture: { image: phone, phone: true, alt: "The open menu on a phone, with My Hub, Calendar, Announcements, and the other pages." },
      result: "The site has its own icon now, and opens at My Hub like an app. You may have to sign in once more.",
      notes: ["It's the same site, so there is nothing to update. You need an internet connection."],
      links: [{ label: "My Hub", href: "/hub" }],
      keywords: "mobile app install home screen iphone android",
    },
    {
      id: "help",
      title: "Get help",
      steps: [
        "Go to the bottom of any page and choose **How to use this page**. The part of this guide that explains the page opens.",
        "For a short answer, choose your avatar at the top right, then **Help**.",
        "Type a few words where it says **What do you want to do?**",
        "Did you find nothing? Under **Still stuck?**, choose **Ask in Q&A** to ask the club, or **Send feedback** if something is broken.",
      ],
      notes: [`You can always ask ${CLUB.advisor.name} or a student leader at a meeting.`],
      links: [{ label: "Help", href: "/hub/help" }],
      keywords: "support question guide manual faq stuck",
    },
  ],
};
