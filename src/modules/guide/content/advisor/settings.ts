import podium from "../../images/advisor-settings-podium.webp";
import signUps from "../../images/advisor-settings-sign-ups.webp";
import type { GuideSection } from "../../types";

export const settings: GuideSection = {
  id: "settings",
  title: "Club settings",
  emoji: "gear",
  tone: "ink",
  summary: "Three switches for the whole club: what they do, and when to use them.",
  tasks: [
    {
      id: "sign-ups",
      title: "Pause or reopen sign-ups",
      intro: "While sign-ups are paused, nobody can create an account, not even with a code that still works. That's useful in the summer break, or when a code has got into the wrong hands.",
      steps: [
        "In the **Admin console**, choose **Settings**, and scroll down to **Club switches**.",
        "Choose the switch next to **Sign-ups with invite codes**.",
        "Do you want to go on with sign-ups? Choose the switch again.",
      ],
      picture: { image: signUps, alt: "The club switches. Sign-ups with invite codes is turned off, with the label Paused and the name of the person who changed it." },
      result: "The label under the switch says **Paused** or **Open**. People who want to join read **Sign-ups are paused** on the sign-up page.",
      notes: [
        "Members don't notice anything. They sign in as usual.",
        "Your codes stay. They work again when you reopen sign-ups, unless they've expired by then.",
        "You can't create new codes during the break, and your overview reminds you that sign-ups are paused.",
        "Is only one code a problem? [Stop that code](/guide/advisor/people#invite) with **Revoke**, and leave sign-ups open.",
      ],
      links: [{ label: "Settings", href: "/admin/settings" }],
      keywords: "registration close stop join summer break invite codes",
    },
    {
      id: "pre-moderation",
      title: "Decide whether posts wait for approval",
      intro: "With **Pre-moderation** on, everything members write in the forum and in Q&A waits until a leader or you have read it. This is the safest way, and it's how the club starts.",
      steps: [
        "In the **Admin console**, choose **Settings**, and scroll down to **Club switches**.",
        "Choose the switch next to **Pre-moderation**. It works at once.",
        "Read the label below it: **On — posts wait for approval**, or **Off — clean posts go live**.",
      ],
      notes: [
        "Turn it off when the group is small, you know everyone, and leaders look at the website every day. Turn it on again when new members join, or when the tone gets unfriendly.",
        "Even when it's off, posts with strong swear words, a phone number, or an email address wait. Insults don't: they stay up until someone reports them.",
        "Links and guides that members share in the library always wait, and blog posts always need a review.",
        "Posts that are waiting when you turn it off keep waiting. Go through them under **Moderation**.",
        "Posts by student leaders don't wait, unless the automatic check notices something.",
      ],
      links: [{ label: "Settings", href: "/admin/settings" }, { label: "Moderation", href: "/admin/moderation" }],
      keywords: "moderation review approve automatic safety posts live",
    },
    {
      id: "leaderboards",
      title: "Turn leaderboards on or off",
      intro: "After a live quiz, a podium shows the best three of the members who agreed to it. This switch hides the podium for everyone.",
      steps: [
        "In the **Admin console**, choose **Settings**, and scroll down to **Club switches**.",
        "Choose the switch next to **Leaderboards**.",
        "Read the label below it: **On for members who opt in**, or **Hidden for everyone**.",
      ],
      picture: { image: podium, alt: "The podium at the end of a live quiz, with three players who agreed to be shown." },
      notes: [
        "Members decide for themselves. **Show me on club leaderboards** in their own settings is off until they turn it on.",
        "Turn it off when winning becomes more important than learning. Everyone still sees their own points.",
        "Guests are never on the podium.",
      ],
      links: [{ label: "Settings", href: "/admin/settings" }],
      keywords: "ranking podium competition scores live quiz opt in",
    },
    {
      id: "elsewhere",
      title: "Find a setting that isn't here",
      intro: "The settings page only has the banner and the three switches. Look for other things here:\n\n- a message at the top of every page: [the site banner](/guide/advisor/website#banner)\n- someone's role, name, grade, or password: [Members](/guide/advisor/people)\n- what visitors can see: [the public website](/guide/advisor/website)\n- a meeting that's cancelled or has a new time: [Club meetings](/guide/leaders/meetings)\n- your own password: [Your first day](/guide/advisor/first-day#password)",
      notes: [
        "Under each switch, you can see who changed it last. Every change is in the [audit log](/guide/advisor/oversight#audit), too.",
        "Some things aren't in the console at all, such as the texts about the club, the day and time of the weekly meeting, or your email address. Ask the person who looks after the website to change them.",
      ],
      keywords: "where change name schedule about contact email configuration",
    },
  ],
};
