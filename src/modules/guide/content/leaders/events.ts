import { CLUB } from "@/config/club";
import checkIn from "../../images/leaders-events-check-in.webp";
import ideas from "../../images/leaders-events-ideas.webp";
import plan from "../../images/leaders-events-plan.webp";
import signUps from "../../images/leaders-events-sign-ups.webp";
import type { GuideSection } from "../../types";

export const events: GuideSection = {
  id: "events",
  title: "Events",
  emoji: "party-popper",
  tone: "coral",
  summary: "Plan an event, fill the spots, and check people in.",
  tasks: [
    {
      id: "plan-event",
      title: "Plan an event",
      intro: `A new event starts as a draft. Only student leaders and ${CLUB.advisor.name} can see it, so you can work on it for as long as you like.`,
      steps: [
        "In the admin console, choose **Events**, then **New event**.",
        "Type a **Title** and a **Summary**. Under **What to expect**, say what people will do and what to bring.",
        "Set the **Date**, **Starts**, and **Ends**. Under **Where**, type the place.",
        "Is there only room for some people? Type the number under **Spots**. With **Keep a waitlist when it's full**, others can wait for a free spot.",
        "Choose **Save draft**.",
      ],
      picture: { image: plan, alt: "The form for a new event, with the title, the summary, the text, the date and the times. On the right, a preview of the event. At the bottom, the button Save draft." },
      result: "Your draft opens. **Before you publish** shows what's still missing. On a phone, it's at the end of the page.",
      notes: [
        "**Preview** at the top shows the page the way members will see it.",
        "**Note for families** is the place for a permission slip, or for when to pick up.",
        "Is it like an earlier event? Open that one, and choose **Duplicate**. You get a new draft with the same details.",
        `Only ${CLUB.advisor.name} can put an event on the public website.`,
      ],
      links: [{ label: "Events in the console", href: "/admin/events" }],
      keywords: "create new event date place spots capacity waitlist draft workshop",
    },
    {
      id: "helpers",
      title: "Ask for helpers",
      steps: [
        "Open your event. If you haven't published it yet, it's in **Events** under **Drafts**. Choose **Helpers**, then **Add a role**.",
        "Type the **Role** and **What they'll do**. Set **How many people** you need.",
        "Choose **Add role**.",
        "Do you want to ask someone yourself? Once they have a spot, choose their name under the role, then choose **Add**.",
      ],
      result: "Members with a spot can pick a role on the event's page. People you add get a notification.",
      notes: [
        "Members see how many helpers are still needed, not who they are.",
        "If a helper cancels their spot, the role is open again.",
      ],
      links: [{ label: "Events in the console", href: "/admin/events" }],
      keywords: "volunteer role job timekeeper setup team help",
    },
    {
      id: "publish-event",
      title: "Publish it, and watch the sign-ups",
      steps: [
        "In **Events**, choose **Drafts** and open your event. Choose **Publish**.",
        "Keep **Tell every member** checked, and choose **Publish event**.",
        "Choose **Sign-ups** to see who has a spot, and who's on the **Waitlist**.",
        "A day or two before the event, choose **Send reminder**, then choose **Send reminder** again to confirm.",
      ],
      picture: { image: signUps, alt: "The sign-ups of an event: two people with a spot, one person on the waitlist, and the button Send reminder on the right." },
      result: `Members see the event on the **Events** page, and can sign up right away. Members, leaders, alumni, and ${CLUB.advisor.name} get a notification. Guests don't.`,
      notes: [
        "Does someone cancel? The first person on the waitlist gets the spot and a notification.",
        "**Give a spot** lets someone in from the waitlist. If the event is full, it adds a spot.",
        "You can send one reminder, and it goes to everyone with a spot. If the event moves to another day, you can send one more.",
        "Members see how many people signed up, not who. Keep the names to yourself, also in the file from **Download CSV**.",
      ],
      links: [{ label: "Events in the console", href: "/admin/events" }],
      keywords: "publish sign up registration waitlist spots full reminder list names export",
    },
    {
      id: "check-in",
      title: "Check people in",
      steps: [
        "On the day of the event, open **Events** in the admin console. On the dark card, choose **Open check-in**.",
        "Under **Keep it open for**, choose how long the code works. Then choose **Open check-in**.",
        "Choose **Projector view** to show the code to everyone. People scan it with their phone, or choose **Check in now** on the event's page and type it. That button appears by itself. **Exit** closes the big view.",
        "Under **Attendance**, choose **Mark present** for people who couldn't use the code.",
      ],
      picture: { image: checkIn, alt: "Check-in is open: the code, the button Projector view, and below it the attendance list with a button Mark present for each person." },
      result: "You see who was there. Everyone who checked in gets XP. People you mark present get the same XP, and a notification.",
      notes: [
        "Did a member come without signing up? They can use the code, too. Or choose **Everyone** in the list, and mark them present. Guests can't check in.",
        "Check-in closes by itself. For people who come late, choose **Open again**. You get a new code.",
        "Don't post the code online. It's for people who are in the room.",
        "You can correct the attendance later. **Mark absent** takes a mistake back.",
      ],
      links: [{ label: "Events in the console", href: "/admin/events" }],
      keywords: "attendance code qr projector present absent day",
    },
    {
      id: "change-event",
      title: "Change the plan, or cancel",
      steps: [
        "Open your event. Under **Details**, change what's different.",
        "Choose **Save changes**. A new time or place goes to everyone who signed up or is waiting.",
        "Can't it happen? Under **Manage**, choose **Cancel event**.",
        "Type a **Reason**, and choose **Cancel event** again.",
      ],
      result: "Everyone who signed up or is waiting gets a notification with your reason. The event's page shows it, too.",
      notes: [
        "If you change something else, such as the summary, nobody gets a notification.",
        "If you add **Spots**, the first people on the waitlist get them right away, and a notification.",
        "Is it back on? **Restore event** brings it back with everyone who had signed up, and tells them.",
        "You can't cancel an event after someone has checked in.",
      ],
      links: [{ label: "Events in the console", href: "/admin/events" }],
      keywords: "move postpone new date place edit cancel call off restore",
    },
    {
      id: "recap",
      title: "Write a recap",
      steps: [
        "After the event, open **Events** in the admin console. Choose **Past**, then **Write a recap** next to your event.",
        "Say what people did, thank your helpers, and say what comes next.",
        "Choose **Post recap**.",
      ],
      result: "Members read it on the event's page. Nobody gets a notification.",
      notes: [
        "A recap is never on the public website, even when the event was. Everyone who signs in can read it, guests too.",
        "Is the attendance missing? You can still take it under **Check-in**.",
      ],
      links: [{ label: "Past events", href: "/admin/events?view=past" }],
      keywords: "report summary after story thank you",
    },
    {
      id: "ideas",
      title: "Turn a member's idea into an event",
      steps: [
        "In the admin console, choose **Events**, then **Ideas**.",
        "Look at how many people would go. Choose **Plan this event**.",
        "Add what's missing, such as the summary, the date, and the place. Choose **Save draft**.",
        "When the plan is ready, choose **Publish**, then **Publish event**.",
      ],
      picture: { image: ideas, alt: "Two ideas from members. One is waiting for approval, with the button Approve. The other has 3 votes and the buttons Plan this event, Not this time, and Hide." },
      result: "The member gets a notification when you save the draft. Everyone who voted for the idea gets one when you publish it.",
      notes: [
        "Is an idea **Awaiting approval**? Read it and choose **Approve**, so that others can see it and vote.",
        "Can't you do it now? Choose **Not this time** and write a kind answer. The member gets a notification, and every member can read your answer.",
      ],
      links: [{ label: "Members' ideas", href: "/admin/events/ideas" }],
      keywords: "suggestion vote propose wish answer decline approve",
    },
  ],
};
