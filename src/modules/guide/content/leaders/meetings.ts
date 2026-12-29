import { CLUB } from "@/config/club";
import agenda from "../../images/leaders-meetings-agenda.webp";
import attendance from "../../images/leaders-meetings-attendance.webp";
import projector from "../../images/leaders-meetings-projector.webp";
import special from "../../images/leaders-meetings-special.webp";
import type { GuideSection } from "../../types";

export const meetings: GuideSection = {
  id: "meetings",
  title: "Club meetings",
  emoji: "calendar",
  tone: "teal",
  summary: "Agenda, check-in code, attendance, and minutes.",
  tasks: [
    {
      id: "prepare",
      title: "Prepare a meeting",
      intro: "The regular meetings are already in the list, and each one has an agenda: the plan for the meeting. Read it, and change it if you want.",
      steps: [
        "In the admin console, choose **Meetings**, and open the meeting.",
        "Go to **Agenda & minutes**. Under **Agenda**, type or change what you'll do, and how long each part takes.",
        "Choose **Save agenda**.",
        "A day before the meeting, go to **Reminder** and choose **Send reminder**. Choose **Send reminder** again to confirm.",
      ],
      picture: { image: agenda, alt: "The part Agenda & minutes of a meeting, with an agenda of four lines and the button Save agenda." },
      result: "Members read the agenda on the meeting's page. The reminder goes to everyone who answered **Going** or **Maybe**.",
      notes: [
        "Saving an agenda doesn't send a notification.",
        "Is there no button **Send reminder**? Then nobody has answered **Going** or **Maybe** yet. Later, you can only send one reminder for each meeting.",
        "Is the time or the room different this time? Change it under **Details**, and choose **Save details**. Everyone who answered **Going** or **Maybe** gets a notification. The public website shows a new time, but not another room.",
      ],
      links: [{ label: "Meetings in the console", href: "/admin/meetings" }],
      keywords: "agenda plan reminder room time change rsvp going",
    },
    {
      id: "check-in",
      title: "Run check-in",
      intro: "Members check in with a code, so you don't have to call out names.",
      steps: [
        "On the day of the meeting, open **Meetings** in the admin console. On the dark card, choose **Open check-in**.",
        "Under **Keep it open for**, choose how long the code works. Then choose **Open check-in**.",
        "Choose **Projector view**. Members scan the code with their phone, or go to the address on the screen and type it.",
        "When everyone is in, choose **Exit**.",
      ],
      picture: { image: projector, alt: "The projector view of the check-in: a large code with six characters, a QR code, the time that is left, and the button Exit." },
      result: "Everyone who checks in gets XP. The big screen counts people, but never shows names.",
      notes: [
        "Check-in closes by itself. **Close check-in** stops it earlier.",
        "Does someone come late? Choose **Open again**. You get a new code.",
        "Is there no projector? Read the code aloud. Members open **Meetings** and choose **Check in now**.",
        "Don't send the code to people who aren't there. If someone's phone doesn't work, [mark them present](/guide/leaders/meetings#attendance).",
      ],
      links: [{ label: "Meetings in the console", href: "/admin/meetings" }],
      keywords: "attendance code qr projector screen late open close",
    },
    {
      id: "attendance",
      title: "Correct the attendance",
      steps: [
        "Open the meeting. If it's over, you find it in **Meetings** under **Past**.",
        "Go to **Attendance**, and type a name under **Find a member**.",
        "Choose **Mark present** if the person was there but didn't check in.",
        "Choose **Mark absent** to take back a mistake.",
      ],
      picture: { image: attendance, alt: "The attendance list of a meeting, with a field to find a member and a button Mark present or Mark absent for each person." },
      result: "People you mark present get the same XP as with the code, and a notification.",
      notes: [
        "**Mark absent** doesn't send a notification. The person keeps the XP.",
        "**Not checked in** shows everyone who's still missing.",
        `Only student leaders and ${CLUB.advisor.name} see this list. Members only see their own attendance.`,
        "**Attendance CSV** at the top saves the list as a file. Keep it private.",
      ],
      links: [{ label: "Past meetings", href: "/admin/meetings?view=past" }],
      keywords: "present absent forgot missing list export csv",
    },
    {
      id: "minutes",
      title: "Write the minutes",
      intro: "Minutes are a short report: what you did, what you decided, and what comes next. They help people who missed the meeting.",
      steps: [
        "After the meeting, open **Meetings** in the admin console. Choose **Past**, and open the meeting.",
        "Go to **Agenda & minutes**, and write your report under **Minutes**.",
        "Choose **Save minutes**.",
      ],
      result: "Everyone who signs in can read them on the meeting's page. Nobody gets a notification.",
      notes: [
        "Use first names only, and leave out anything private.",
        "You can add to them later. Change the text, and choose **Save minutes** again.",
      ],
      links: [{ label: "Past meetings", href: "/admin/meetings?view=past" }],
      keywords: "report notes summary decisions protocol recap",
    },
    {
      id: "special-meeting",
      title: "Add a special meeting",
      intro: "For a guest speaker, a workshop, or anything else that isn't on the regular day.",
      steps: [
        "In the admin console, choose **Meetings**, then **Add a special meeting**.",
        "Type a **Title**. Set the **Date**, **Starts**, **Ends**, and the **Location**.",
        `Keep **Send members an in-app notification about it** checked. Then members, leaders, alumni, and ${CLUB.advisor.name} hear about it. Guests don't.`,
        "Choose **Add meeting**.",
      ],
      picture: { image: special, alt: "The window Add a special meeting, with a title, the date, the times, the location, the checked box for the notification, and the button Add meeting." },
      result: "Its page opens. Members find the meeting under **Meetings**, can say if they're coming, and check in like at any other meeting.",
      notes: [
        "There can only be one meeting per day.",
        "The title, the date, and the time are also on the public website, under **Schedule**. Leave names out of the title.",
        "Do you need spots, a waitlist, or helpers? [Plan an event](/guide/leaders/events#plan-event) instead.",
      ],
      links: [{ label: "Meetings in the console", href: "/admin/meetings" }],
      keywords: "extra additional guest speaker workshop new date create",
    },
    {
      id: "cancel-meeting",
      title: "Cancel a meeting",
      steps: [
        "In the admin console, choose **Meetings**, and open the meeting.",
        "Choose **Cancel meeting…** and type the **Reason members will see**.",
        "Choose **Cancel meeting**.",
      ],
      result: "Everyone who answered **Going** or **Maybe** gets a notification with your reason. The others see it on the **Meetings** page. Families see on the public **Schedule** page that it's cancelled, but not why.",
      notes: [
        "Is it soon? [Publish an announcement](/guide/leaders/announcements#publish), too. It goes to everyone.",
        "To move a meeting to another day, cancel it and add a special meeting.",
        "**Restore meeting** brings it back, and tells the same people.",
        "You can't cancel a meeting after someone has checked in.",
      ],
      links: [{ label: "Meetings in the console", href: "/admin/meetings" }],
      keywords: "call off move postpone snow restore delete",
    },
  ],
};
