import feedback from "../../images/advisor-oversight-feedback.webp";
import hours from "../../images/advisor-oversight-hours.webp";
import opportunities from "../../images/advisor-oversight-opportunities.webp";
import overview from "../../images/advisor-oversight-overview.webp";
import updates from "../../images/advisor-oversight-updates.webp";
import type { GuideSection } from "../../types";

export const oversight: GuideSection = {
  id: "oversight",
  title: "Keep an eye on things",
  emoji: "bar-chart",
  tone: "grape",
  summary: "What needs you, feedback, volunteering, insights, and the audit log.",
  tasks: [
    {
      id: "overview",
      title: "See what needs you",
      intro: "The first page of the admin console lists what waits for a decision. Look at it once or twice a week: the website never sends emails.",
      steps: [
        "Open the **Admin console**, and read **Needs your attention** at the top.",
        "Choose a line. It takes you to the page where you can deal with it.",
        "Choose **Overview** in the menu to come back, and go on with the next line.",
      ],
      picture: { image: overview, alt: "The list Needs your attention, with a feedback message, a post, a report, a member who waits for a parent's permission, and volunteer hours." },
      result: "A line goes away when its work is done. At the end, you see **You're all caught up.** Only **Sign-ups are paused** stays until you open them again.",
      notes: [
        "Start with reports, because someone may need help. [Handle a report](/guide/leaders/moderation#report) shows how. Unlike your leaders, you also see who sent it.",
        "Feedback, parents' permission, and volunteer hours only wait for you. Your leaders can do the rest, except their own posts and reports about them. Those wait for another leader or you.",
        "Posts are waiting for days? Ask your leaders to look every day or two.",
      ],
      links: [{ label: "Overview", href: "/admin" }],
      keywords: "dashboard to do list waiting tasks attention weekly",
    },
    {
      id: "feedback",
      title: "Answer feedback about the website",
      intro: "Members write to you with the **Feedback** button: an idea, a mistake they found, or a question.",
      steps: [
        "In the **Admin console**, choose **Feedback**, then **Needs reply**, and open a message.",
        "Write your answer under **Reply**, and choose **Send**.",
        "Under **Status**, choose what happens next, for example **Planned — It's on the list.**",
        "Choose the button below it, such as **Mark as Planned**.",
      ],
      picture: { image: feedback, alt: "A member's idea with the field for your reply below it, and the status on the right." },
      result: "The member gets a notification, and finds your answer and the status under **Feedback**.",
      notes: [
        "Feedback is private. Only the member, you, and an AI assistant that helps to look after the website can read it. The assistant never gets the member's name.",
        "The assistant answers, too. Its replies have the label **AI**. Is one wrong? Choose **Hide from member**.",
        "Choose **Internal note** above the text field to write something down that the member won't see. The assistant can read it, so leave out private things.",
        "Does a message sound as if someone needs help? Talk to the student in person.",
      ],
      links: [{ label: "Feedback in the console", href: "/admin/feedback" }],
      keywords: "reply bug idea message suggestion status ai assistant",
    },
    {
      id: "updates",
      title: "Tell members what has changed on the website",
      intro: "Did someone's feedback lead to something new? A short post shows members that writing to you is worth it.",
      steps: [
        "In the **Admin console**, choose **Feedback**, then **Updates**, and then **New update**.",
        "Under **Kind of update**, choose what it's about, and type a **Title**.",
        "Under **What changed**, say in one or two sentences what members will notice.",
        "Under **Feedback that inspired it**, tick the messages that led to the change.",
        "Choose **Save draft**. In the list, read it once more and choose **Publish**, then **Publish** again.",
      ],
      picture: { image: updates, alt: "The form for an update: the kind, a title, what changed, and the messages that led to it." },
      result: "Everyone who can send feedback finds it under **Feedback**, **What's new**. The members whose messages you ticked get a notification.",
      notes: [
        "Don't name the members who wrote to you.",
        "The assistant writes drafts, too. They have the label **Drafted by AI**, and nobody sees them until you publish them.",
        "**Edit** corrects a post, and **Unpublish** hides it again.",
      ],
      links: [{ label: "Updates in the console", href: "/admin/feedback/updates" }, { label: "What's new", href: "/feedback/updates" }],
      keywords: "what's new changelog release post you said we did thank members",
    },
    {
      id: "hours",
      title: "Approve volunteer hours",
      intro: "Members write down where they helped and for how long. The hours only count when you've approved them.",
      steps: [
        "In the **Admin console**, choose **Volunteer hours**. The entry that has waited longest is at the top.",
        "Check the date, the organization, and the number of hours.",
        "Is everything right? Choose **Approve**, add a kind note if you like, and choose **Approve hours**.",
        "If not, choose **Don't approve**, write what should change, and choose **Don't approve** again.",
      ],
      picture: { image: hours, alt: "An entry with the date, the organization, and two hours, and the buttons Approve and Don't approve." },
      result: "The member gets a notification with your note. Approved hours are on the service record that members can print.",
      notes: [
        "The website can't check the hours with the organization. If you aren't sure, ask the student first.",
        "After **Don't approve**, the member logs the hours again as a new entry.",
        "You can change a decision later. Your earlier ones are under **Approved** and **Not approved**.",
        "The printed record has a line for your signature.",
      ],
      links: [{ label: "Volunteer hours", href: "/admin/volunteer" }],
      keywords: "service hours log reject signature record community service",
    },
    {
      id: "opportunities",
      title: "Keep the list of places to help up to date",
      intro: "Under **Volunteer**, members find organizations that welcome young helpers. You decide who is on that list.",
      steps: [
        "In the **Admin console**, choose **Volunteer hours**, then **Opportunities**, and then **Add opportunity**.",
        "Fill in the **Organization**, the **Role or program**, the **Category**, and a **Description** in your own words.",
        "Copy the **Age requirement** from the organization's own website, and type the **Youngest age**. Is there no age on it? Leave both empty. Members then read **Check with organization**.",
        "Type the **Location**, and paste the address of that website into **Official page**.",
        "Choose **Add listing**.",
      ],
      picture: { image: opportunities, alt: "The form for a new place to help, with the organization, the program, the category, a description, and the age requirement." },
      result: "Members see it under **Volunteer** right away, and can choose it when they log hours.",
      notes: [
        "Only add organizations whose own website says that young people can help. Families trust this list.",
        "Look through the list twice a year, because dates and rules change. Choose **Edit**, correct it, and set **Checked on the official page** to this month.",
        "Has a program ended? Choose **Archive** next to it, then **Archive** again. Hours that members have logged for it stay.",
        "Phone numbers and email addresses aren't allowed here. Families find them on the official page.",
      ],
      links: [{ label: "Opportunities in the console", href: "/admin/volunteer/opportunities" }, { label: "Volunteer", href: "/volunteer" }],
      keywords: "organizations listing volunteer places programs add archive age",
    },
    {
      id: "insights",
      title: "See how the club is doing",
      intro: "Insights shows how many members take part, what they learn, and how long questions wait for an answer. The member report is a list for your records.",
      steps: [
        "In the **Admin console**, choose **Insights**.",
        "Choose a period at the top, such as **Last 4 weeks** or **Last 6 months**.",
        "Read **Participation**, **Learning**, **Classes**, and **Events and community**. You see totals here, but no names.",
        "Do you need a list of the members? Choose **Member report (CSV)**, and open the file in Excel or Google Sheets.",
      ],
      result: "The file has one line per person: name, role, and grade, and how many meetings, classes, events, lessons, and volunteer hours each one has.",
      notes: [
        "The report has names in it. Keep the file private, and delete it when you no longer need it.",
        "It has no scores and nothing that students wrote.",
        "The period you chose doesn't change it. The file counts everything since each person joined.",
        "Guests and paused accounts aren't in it. At the end of the year, download it before you pause or delete anyone.",
      ],
      links: [{ label: "Insights", href: "/admin/insights" }],
      keywords: "statistics numbers report export excel csv attendance download",
    },
    {
      id: "audit",
      title: "Look up who did what",
      intro: "The audit log keeps every important change with a name and a time: who approved a post, changed a role, or published an announcement.",
      steps: [
        "In the **Admin console**, choose **Audit log**. It's the last tool in the menu.",
        "Choose **All activity** to pick one kind of change, or **Anyone** to pick one of your leaders.",
        "Read the lines. The newest is at the top, and **Older entries** at the bottom goes further back.",
      ],
      notes: [
        "Is it about one member's account? Open **Members**, choose the three dots next to the name, and choose **View activity**.",
        "It lists changes, not what someone read or looked at.",
        "Only advisors can open it, and nobody can change or delete a line.",
      ],
      links: [{ label: "Audit log", href: "/admin/audit" }],
      keywords: "history record trace changes who when",
    },
  ],
};
