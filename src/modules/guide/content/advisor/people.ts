import invite from "../../images/advisor-people-invite.webp";
import password from "../../images/advisor-people-password.webp";
import permission from "../../images/advisor-people-permission.webp";
import role from "../../images/advisor-people-role.webp";
import type { GuideSection } from "../../types";

export const people: GuideSection = {
  id: "people",
  title: "Members and invites",
  emoji: "ticket",
  tone: "teal",
  summary: "Invite people, confirm permission, and help with passwords and roles.",
  tasks: [
    {
      id: "invite",
      title: "Invite someone",
      intro: "Nobody can join without an invite code from you. One code can be for one person or for a whole class.",
      steps: [
        "Open the **Admin console** and choose **Invites**. It's near the end of the menu.",
        "Under **Who is it for?**, choose what the person will be. For a student, that's **Student member**.",
        "Under **How many people can use it?**, choose **1** for one person, or a number for a group.",
        "Choose how long the code works under **Expires after**, and add a **Private note**, so you remember who it was for.",
        "Choose **Create invite**.",
        "Choose **Print invite card**, then **Print card**, and hand it over. Or choose **Copy link** and paste the link into a message.",
      ],
      picture: { image: invite, alt: "The form for an invite: who it is for, how many people can use it, when it expires, a private note, and the button Create invite." },
      result: "Whoever uses the code gets an account. You get a notification with the person's name, under the bell in **My Hub**.",
      notes: [
        "The card has a QR code that fills in the invite code. **4 per page** and **8 per page** print a sheet to cut up.",
        "**Invite codes** at the bottom of the page shows how often each code was used. **Revoke** stops a code. Accounts made with it stay.",
        "Codes that are used up, expired, or stopped are under **All**.",
        "Parents and speakers get a guest account: they can read and learn, but not post or join classes.",
        "A code can't make someone an advisor. [Change the role](/guide/advisor/people#role) after they've joined.",
      ],
      links: [{ label: "Invites", href: "/admin/invites" }],
      keywords: "code qr card print sign up new member join parent guest",
    },
    {
      id: "permission",
      title: "Confirm a parent's permission",
      intro: "Members under 13 can't post or turn in class work before a parent or guardian has said yes. Get that in writing first: an email or a signed note. The website doesn't contact parents.",
      steps: [
        "Open the **Admin console** and choose **Members**.",
        "Choose **Waiting for consent** at the top.",
        "Next to the student, choose **Confirm consent**.",
        "Do you have the permission? Choose **Yes, consent received**.",
      ],
      picture: { image: permission, alt: "The list of members who wait for consent, with the button Confirm consent next to a student." },
      result: "The student can post from now on, and gets a notification. The posts are still checked like everyone else's.",
      notes: [
        "Keep the email or the note. The website only saves that you confirmed it, and when.",
        "Until then, the student can already learn, join classes and events, and check in.",
        "Does a parent change their mind? Or did someone under 13 say at sign-up that they're older? Find the student in **Members**, choose **Parent consent…** in the menu with the three dots, then **Waiting for parent**, and **Save**. What the student has posted before stays, unless you hide it.",
        "When a student turns 13, choose **Not needed** in the same window.",
      ],
      links: [{ label: "Members waiting for consent", href: "/admin/users?consent=pending" }],
      keywords: "consent under 13 parent guardian approve allow child",
    },
    {
      id: "password",
      title: "Give someone a new password",
      intro: "The website never sends email, so people who forget their password come to you.",
      steps: [
        "Open the **Admin console**, choose **Members**, and type the person's name into the search field.",
        "Choose **Reset password…** in the menu with the three dots, next to the name.",
        "Choose **Reset password**. You see a **Temporary password**, only this once.",
        "Write it down or choose **Copy password**, give it to the person yourself, and choose **Done**.",
      ],
      picture: { image: password, alt: "A member found by name, with the menu behind the three dots open and Reset password in it." },
      result: "The person signs in with it, types it once more on the next page, and chooses a new password there.",
      notes: [
        "Only do this for someone who asks you in person, so nobody gets into a classmate's account.",
        "The old password stops working at once, and the person is signed out everywhere.",
        "Did the new one get lost? Do it again.",
        "For your own password, see [Change your password](/guide/advisor/first-day#password).",
      ],
      links: [{ label: "Members", href: "/admin/users" }],
      keywords: "forgot reset login sign in locked out",
    },
    {
      id: "role",
      title: "Change someone's role",
      intro: "A role decides what someone can do. Change it when a student becomes a leader, stops being one, or graduates.",
      steps: [
        "In **Members**, find the person, and choose **Change role…** in the menu with the three dots.",
        "Choose the new role. Below each one, you can read what it allows.",
        "Choose **Save role**.",
      ],
      picture: { image: role, alt: "The window for changing a role, with Student Leader chosen and the button Save role." },
      result: "It works at once, and the person gets a notification. Someone who is on the website at that moment sees the new menu within a minute.",
      notes: [
        "Choose **Alumni** when someone graduates. They keep everything and can take part like a member, but a leader loses the tools for leaders. Then [correct the grade](/guide/advisor/people#details), too.",
        "**Advisor / Admin** can do everything you can. Give it only to an adult you trust, never to a student.",
      ],
      links: [{ label: "Members", href: "/admin/users" }],
      keywords: "leader promote officer alumni graduate permissions",
    },
    {
      id: "details",
      title: "Correct a name or a grade",
      intro: "Grades don't move up by themselves. At the start of a school year, every student needs the next one.",
      steps: [
        "In **Members**, find the person, and choose **Edit name & grade…** in the menu with the three dots.",
        "Change the **Display name** or the **Grade**.",
        "Choose **Save changes**.",
      ],
      result: "The new name is everywhere, even on posts the person wrote before.",
      notes: [
        "Use a first name and the first letter of the last name, never a full name.",
        "Has the person graduated? Choose **Adult / alumni (no grade)** as the grade.",
        "Members can change their display name themselves. Nobody can change a username, not even you.",
      ],
      links: [{ label: "Members", href: "/admin/users" }],
      keywords: "rename spelling next grade school year profile fix username",
    },
    {
      id: "pause",
      title: "Pause an account",
      intro: "When someone breaks the rules again after a warning, or a parent asks for a break, you can lock the account for a while.",
      steps: [
        "In **Members**, find the person, and choose **Pause account…** in the menu with the three dots.",
        "Under **How long?**, choose a time. Add a **Reason** for your records.",
        "Choose **Pause account**.",
      ],
      result: "The person is signed out everywhere and can't sign in. Posts, progress, and classes stay as they are.",
      notes: [
        "People only find out when they try to sign in. So talk to them first, and to their family if it's serious.",
        "It ends by itself after the time you chose. Only with **Until I unpause it**, it lasts until you end it.",
        "To end it earlier, choose **Unpause account…** in the same menu.",
        "Their spots at events during the pause go to the next people in line.",
      ],
      links: [{ label: "Members", href: "/admin/users" }],
      keywords: "block ban suspend lock unpause timeout",
    },
    {
      id: "delete",
      title: "Delete an account",
      intro: "Families can ask for this at any time. It can't be undone, so pause the account if you aren't sure.",
      steps: [
        "In **Members**, find the person, and choose **Delete account…** in the menu with the three dots.",
        "Read what will be gone, and type the username to confirm.",
        "Choose **Delete account**.",
      ],
      result: "The account is gone, with everything that belonged to it: posts, class work, progress, certificates, and volunteer hours. Discussions and questions the person started are gone, too, together with everyone's replies.",
      notes: [
        "Does the person need their records? Let them print their certificates and [their volunteer hours](/guide/students/volunteering#print-record) first.",
        "What a leader made for the club stays: classes, courses, quizzes, events, and announcements. Does the leader teach a class? Open the class first, choose **People**, then **Add a co-teacher**, so that someone can go on with it.",
        "Someone who graduates doesn't have to go. [Change the role](/guide/advisor/people#role) to **Alumni** instead.",
      ],
      links: [{ label: "Members", href: "/admin/users" }],
      keywords: "remove erase privacy request leave close",
    },
  ],
};
