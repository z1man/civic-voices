import { CLUB } from "@/config/club";
import event from "../../images/visitors-families-event.webp";
import waiting from "../../images/visitors-families-waiting.webp";
import type { GuideSection } from "../../types";

export const families: GuideSection = {
  id: "families",
  title: "For parents and guardians",
  emoji: "shield",
  tone: "leaf",
  summary: "Give permission, see how members are protected, and know whom to ask.",
  tasks: [
    {
      id: "permission",
      title: "Give permission for a child under 13",
      intro: `Children who are 12 or younger can join and learn right away. They can post and turn in class work once ${CLUB.advisor.name}, the club's advisor, has your permission in writing.`,
      steps: [
        "Your child [creates an account](/guide/visitors/join#create-account) and chooses **No, I'm 12 or younger**.",
        "Choose **Join** in the menu. In the box **For parents & guardians**, open the **Privacy notice** and the **Community guidelines**. They say what the club collects, who sees it, and how members treat each other.",
        `Choose **Join** again. In the same box, choose **Email ${CLUB.advisor.name}** and write that you agree. Add your child's name and username. A signed note that your child brings to a meeting is fine, too.`,
        `${CLUB.advisor.name} confirms it on the website. Behind the bell at the top, your child sees **You're all set to post!**`,
      ],
      picture: { image: waiting, alt: "What your child sees until you agree: Almost ready to post, with a list of what works already and what comes later." },
      result: "Your child can now post in the forum and Q&A, turn in class work, and write for the blog.",
      notes: [
        `Does nothing happen when you choose **Email ${CLUB.advisor.name}**? Write to ${CLUB.advisor.email} from your own email.`,
        "The picture shows what your child sees until then. You don't need an account for any of this.",
        `Did you change your mind? Tell ${CLUB.advisor.name}. She can switch posting off again, and what your child has posted stays until your child deletes it or she hides it. She can also delete the account with everything in it.`,
      ],
      links: [
        { label: "Join", href: "/join" },
        { label: "Privacy notice", href: "/privacy" },
      ],
      keywords: "consent agree under 13 twelve approve allow",
    },
    {
      id: "protection",
      title: "See how your child is protected",
      intro: "Members use a display name and an animal as their avatar. The club asks for no email address, no phone number, and no photo.",
      steps: [
        "Go to the bottom of the home page, and choose **Privacy**.",
        "Read **The short version**.",
        "Choose **Who can see what** and look up your child's name, posts, grades, or attendance.",
        "Choose **Community guidelines** at the bottom of the page. They say how members treat each other, and what moderators do.",
      ],
      notes: [
        "There are no private messages between members, and nobody can upload photos or files.",
        `A filter checks every post. New posts usually wait until a student leader or ${CLUB.advisor.name} has read them.`,
        `Class work and grades are for your child, ${CLUB.advisor.name}, and the teachers of that class, who can be student leaders. Classmates never see them.`,
        `Only people who are signed in can read what your child posts. The club blog is the exception: everyone on the internet can read it. A student leader or ${CLUB.advisor.name} reads each post there first, and it shows the display name only.`,
      ],
      links: [
        { label: "Privacy notice", href: "/privacy" },
        { label: "Community guidelines", href: "/guidelines" },
      ],
      keywords: "safe safety privacy data moderation messages photos strangers chat",
    },
    {
      id: "concern",
      title: "Raise a concern",
      intro: `Did something on the website or at a meeting worry you or your child? Tell ${CLUB.advisor.name}. Nothing is too small to ask about.`,
      steps: [
        `Go to the bottom of the home page, and choose **Contact ${CLUB.advisor.name}**. Your email app opens. Does nothing happen? Write to ${CLUB.advisor.email} from your own email.`,
        "Write what happened and where: the name of the page or the title of the post, and the day.",
        "Is it about a post? Ask your child to choose **Report** next to it as well. The moderators are told right away, and they can hide it.",
      ],
      notes: [
        "Is someone in danger? Call 911 first. Nobody watches the website around the clock.",
        `Reports stay confidential. Moderators see what was reported, and only ${CLUB.advisor.name} sees who sent it.`,
        `${CLUB.advisor.name} can hide a post, and she can pause or delete an account.`,
      ],
      links: [{ label: "Community guidelines", href: "/guidelines" }],
      keywords: "complain bullying unkind unsafe worried report problem contact",
    },
    {
      id: "follow",
      title: "Follow what the club does",
      steps: [
        "Choose **News** in the menu to read the club's announcements. The club never sends email, so bookmark this page and look at it now and then.",
        "Choose **Events** and open one. The note **For families** tells you about things like rides home and forms to sign.",
        "Choose **Schedule**, then **Add to calendar**, to have the meetings in [your own calendar](/guide/visitors/look-around#calendar).",
        `Do you want to see what members see? Ask ${CLUB.advisor.name} for a [guest account](/guide/visitors/guest-account).`,
      ],
      picture: { image: event, alt: "The page of an event, with a note For families about the start and the ride home, and the date and time on the right." },
      notes: [
        "Some announcements and events are only for members. You see them with a guest account.",
        "Parents can't look into a student's account. Ask your child to show you **Classes** and **Achievements**.",
      ],
      links: [
        { label: "News", href: "/news" },
        { label: "Events", href: "/events" },
        { label: "Meeting schedule", href: "/schedule" },
      ],
      keywords: "news newsletter email updates parents grades progress",
    },
  ],
};
