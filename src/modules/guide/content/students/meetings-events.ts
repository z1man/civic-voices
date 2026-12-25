import checkIn from "../../images/students-meetings-events-check-in.webp";
import ideas from "../../images/students-meetings-events-ideas.webp";
import rsvp from "../../images/students-meetings-events-rsvp.webp";
import signUp from "../../images/students-meetings-events-sign-up.webp";
import type { GuideSection } from "../../types";

export const meetingsEvents: GuideSection = {
  id: "meetings-events",
  title: "Meetings and events",
  emoji: "calendar",
  tone: "coral",
  summary: "Say if you're coming, sign up for events, and check in.",
  under13: "suggest an event",
  tasks: [
    {
      id: "rsvp",
      title: "Say if you're coming to a meeting",
      intro: "Your answer helps the student leaders plan seats and snacks.",
      steps: [
        "Choose **Meetings** in the menu. The next meeting is at the top.",
        "Under **Will you be there?**, choose **Going**, **Maybe**, or **Can't make it**.",
        "To answer for a later meeting, open it under **Coming up** and answer there.",
      ],
      picture: { image: rsvp, alt: "The next meeting with its date, time, and place, and below it the answers Going, Maybe, and Can't make it." },
      result: "Your answer is saved at once. You can change it until the meeting is over.",
      notes: [
        "If you answer **Going** or **Maybe**, you get a notification when the time or place changes or the meeting is cancelled.",
        "While check-in is open, you find the three answers under **View agenda** or **Meeting details**.",
        "Other members see how many people are going, but not who. Student leaders see the names.",
        "**Add to calendar** gives you a file with the meeting. [How to put it in your calendar](/guide/visitors/look-around#calendar)",
      ],
      links: [{ label: "Meetings", href: "/meetings" }, { label: "Calendar", href: "/hub/calendar" }],
      keywords: "rsvp attend absent sick going schedule tuesday next meeting",
    },
    {
      id: "check-in",
      title: "Check in at a meeting or an event",
      intro: "At the start, a student leader shows a code and a QR code on the big screen. When you check in, the club knows that you were there.",
      steps: [
        "Point your phone's camera at the QR code, and open the link it shows.",
        "Sign in, if the page asks you to. The code is already filled in for you.",
        "Choose **Check in**.",
        "Don't have a phone? On any computer, choose **Meetings** in the menu, then **Check in now**. Type the code from the screen and choose **Check in**.",
      ],
      picture: { image: checkIn, phone: true, alt: "The check-in page on a phone, with the code filled in and the button Check in below it." },
      result: "You see that you're checked in, and you get 30 XP.",
      notes: [
        "For an event without a phone, choose **Events** in the menu, then **Check in**. You can check in even if you didn't sign up.",
        "The code works for a short time only, so check in when you arrive.",
        "Are you late, or doesn't the code work? Ask a student leader to mark you present. You get the same XP.",
      ],
      links: [{ label: "Check in at a meeting", href: "/meetings/check-in" }, { label: "Check in at an event", href: "/hub/events/check-in" }],
      keywords: "attendance present qr code scan camera late",
    },
    {
      id: "sign-up",
      title: "Sign up for an event, or give up your spot",
      steps: [
        "Choose **Events** in the menu, and open an event.",
        "Read **What to expect**. If there's a box **For your family**, show it at home.",
        "Choose **Sign up**. Is the event full? Then choose **Join the waitlist**.",
        "Can't you come after all? Open the event again, choose **Cancel my spot**, and choose it again to confirm.",
      ],
      picture: { image: signUp, alt: "An event with What to expect and the box For your family on the left, and the date, the spots left, and the button Sign up on the right." },
      result: "After you sign up, the page says **You have a spot**. All your events are under **You're signed up** on the **Events** page.",
      notes: [
        "On the waitlist, you see your number in line. When someone cancels, the first person in line gets the spot right away, and a notification. If you can't come anymore, choose **Leave the waitlist**, and choose it again to confirm.",
        "If you give up your spot and sign up again later, you're at the end of the line.",
        "Others see how many people signed up, but not who. Student leaders see the names.",
        "Is it online? If you have a spot, **Join online** appears on the page 15 minutes before the start.",
      ],
      links: [{ label: "Events", href: "/hub/events" }],
      keywords: "register waitlist cancel leave full workshop trip join",
    },
    {
      id: "help-out",
      title: "Help at an event",
      steps: [
        "Choose **Events** in the menu, open the event, and choose **Sign up**. Helpers need a spot, too.",
        "Read the jobs under **Lend a hand**.",
        "Choose **I'll help** next to the job you'd like.",
      ],
      result: "The job says **You're helping with this**.",
      notes: [
        "**All set** means that this job has enough helpers.",
        "Did you change your mind? Choose **Give it back**, so that someone else can take it. If you cancel your spot, you give back your job, too.",
        "Is **Lend a hand** missing? Then this event doesn't need helpers.",
      ],
      links: [{ label: "Events", href: "/hub/events" }],
      keywords: "helper role volunteer job crew set up",
    },
    {
      id: "ideas",
      title: "Vote for ideas, and suggest an event",
      steps: [
        "Choose **Events** in the menu, then **Ideas**.",
        "Would you go to something on the list? Choose **I'd go** next to it. Choose it again to take it back.",
        "Do you have an idea of your own? Type it under **What should we do?**, and say more under **Tell us more**.",
        "Choose **Send idea**.",
      ],
      picture: { image: ideas, alt: "The page Event ideas: ideas with the button I'd go on the left, and the form Suggest an event on the right." },
      result: "Your idea is under **Your ideas**. It may [wait for approval](/guide/students/discussions#approval) before others can vote for it.",
      notes: [
        "On a phone, the form is below the ideas. **Suggest an event** at the top takes you there.",
        "Others see how many people would go, but not who.",
        "The student leaders answer ideas. Look under **Planned** and **Not this time**, or wait for a notification.",
        "You can change your idea until it has an answer.",
      ],
      links: [{ label: "Event ideas", href: "/hub/events/ideas" }],
      keywords: "propose request poll wish plan",
    },
  ],
};
