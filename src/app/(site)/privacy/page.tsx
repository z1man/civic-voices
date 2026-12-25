import Link from "next/link";
import { Check, Mail, X } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { advisorMailto } from "@/modules/site/content";
import { PolicyLayout, PolicyList, PolicySection } from "@/modules/site/components/policy";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

const { advisor, grades } = CLUB;

export const metadata = pageMetadata({
  title: "Privacy notice",
  description: `A plain-language privacy notice for ${CLUB.name} families: what we collect (very little), what we never collect, who can see what, and how to delete an account.`,
  path: "/privacy",
});

const SECTIONS = [
  { id: "what-we-collect", title: "What we collect" },
  { id: "what-we-dont", title: "What we don't collect" },
  { id: "who-sees-what", title: "Who can see what" },
  { id: "under-13", title: "Students under 13" },
  { id: "cookies-security", title: "Cookies & security" },
  { id: "no-ads", title: "No ads, no selling" },
  { id: "where-data-lives", title: "Where data is stored" },
  { id: "deleting", title: "Keeping & deleting data" },
  { id: "changes", title: "Changes & school review" },
];

const SHORT_VERSION = [
  "We collect as little as possible: a username, display name, grade, age band, and what members do in the hub.",
  "We never ask students for an email address, phone number, photo, or location.",
  "Progress and scores are private. Leaderboards are opt-in.",
  "Feedback you send about the site is private. The advisor and an AI coding assistant read it, and the AI is never given your name.",
  "No ads, no tracking, and we never sell or share personal information.",
  `Families can ask ${advisor.name} to delete an account at any time.`,
];

const VISIBILITY: { what: string; who: string }[] = [
  { what: "Club information, courses, the meeting schedule, public events and news, and published blog posts (with the author's display name)", who: "Everyone" },
  { what: "Display name, @username, avatar, role, grade, and badges", who: "Signed-in members" },
  { what: "Posts in members-only spaces: forum, Q&A, event ideas, and shared resources (after moderation)", who: "Signed-in members" },
  {
    what: "Class assignments, scores, feedback, and class attendance",
    who: `You, the teachers of that class, and ${advisor.name}. Classmates only see that you're in the class`,
  },
  { what: "Quiz scores and course progress", who: `Only you. ${advisor.name} sees totals, such as how many lessons you finished. The host of a live quiz sees how its players did` },
  { what: "Meeting attendance", who: `You, ${advisor.name}, and the student leaders` },
  { what: "Volunteer hours", who: `You and ${advisor.name}` },
  { what: "Speech logs and the feedback on them", who: "You, the classmates you invite, and the club's moderators" },
  { what: "Drafts in the Writing Lab", who: "Only you, until you ask for feedback. Then members can read the version you share, once a moderator approves it" },
  { what: "Notes you take in a lesson, and resources you save", who: "Only you" },
  { what: "Event sign-ups", who: "You and the club's leaders. Everyone else sees only numbers, such as how many spots are left, never who is coming" },
  { what: "Whether you've confirmed an announcement that asks for it", who: `You, ${advisor.name}, and the student leaders` },
  { what: "A course certificate checked by its code", who: "Anyone who has the code sees the course and the date, never your name" },
  { what: "Leaderboard rankings", who: "Only if you opt in (members only)" },
  {
    what: "Feedback you send about the site, and the replies to it",
    who: `You, ${advisor.name}, and the AI coding assistant that helps maintain the site (it is never given your name or username)`,
  },
  { what: "Account settings, such as role and parent-permission status", who: `${advisor.name}` },
];

export default function PrivacyPage() {
  return (
    <>
      <SitePageHeader
        eyebrow="For families"
        title="Privacy notice"
        description={`How ${CLUB.name} handles information about its members — in plain language.`}
        emoji="lock"
        tone="teal"
      >
        <p className="text-sm text-muted-foreground">Last updated December 2026</p>
      </SitePageHeader>

      <Container className="py-12 sm:py-16">
        <PolicyLayout
          toc={SECTIONS}
          aside={
            <div className="rounded-2xl bg-teal-soft p-5 text-sm ring-1 ring-teal/15">
              <Emoji name="speech-balloon" size={32} decorative />
              <p className="mt-2 font-semibold">Questions about privacy?</p>
              <p className="mt-1 text-muted-foreground">
                <a href={advisorMailto("Privacy question")} className="font-semibold text-primary underline-offset-4 hover:underline">
                  Email {advisor.name}
                </a>
                , the club {advisor.title.toLowerCase()}.
              </p>
            </div>
          }
        >
          <section aria-labelledby="short-version-title" className="relative overflow-hidden rounded-2xl bg-card p-6 shadow-sm ring-1 ring-foreground/8 sm:p-8">
            <div className="flex items-center gap-3">
              <Emoji name="shield" size={40} decorative />
              <h2 id="short-version-title" className="font-display text-2xl font-semibold tracking-tight">
                The short version
              </h2>
            </div>
            <ul className="mt-5 space-y-3">
              {SHORT_VERSION.map((item) => (
                <li key={item} className="flex gap-3 text-[0.9375rem] leading-relaxed">
                  <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-leaf-soft text-leaf-ink">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <PolicySection id="what-we-collect" number={1} title="What we collect" emoji="clipboard" tone="teal">
            <p>Only what the members hub needs to work:</p>
            <PolicyList
              items={[
                <>
                  <strong>Username</strong> — used to sign in, and shown to other members as @username.
                </>,
                <>
                  <strong>Display name</strong> — the name other members see. We suggest a first name and last initial.
                </>,
                <>
                  <strong>Grade</strong> — shown on your members-only profile.
                </>,
                <>
                  <strong>Age band</strong> — whether a student is under 13 or 13 and older (we never ask for a birthday).
                </>,
                <>
                  <strong>Password</strong> — stored only as a secure, one-way hash. Nobody can read it, not even the advisor.
                </>,
                <>
                  <strong>Avatar</strong> — the 3D emoji and color you choose.
                </>,
                <>
                  <strong>Learning</strong> — course progress, lesson notes, quiz answers and scores, certificates, and for classes you
                  join: the work you turn in, scores, feedback, and attendance.
                </>,
                <>
                  <strong>Taking part</strong> — posts and replies, writing drafts, speech logs, shared and saved resources, sign-ups and
                  attendance for meetings and events, announcements you&apos;ve read, volunteer hours, XP, and badges.
                </>,
                <>
                  <strong>Feedback about the site</strong> — your message and, unless you switch it off, the page you were on, your screen
                  size, light or dark mode, and browser type.
                </>,
                <>
                  <strong>Sign-in and security details</strong> — a sign-in cookie, plus the IP address and browser type saved with each
                  sign-in session. IP addresses are also used briefly to slow down repeated sign-in attempts.
                </>,
              ]}
            />
          </PolicySection>

          <PolicySection id="what-we-dont" number={2} title="What we don't collect" emoji="cross-mark" tone="coral">
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                "Email addresses — accounts use a placeholder address that never sends or receives mail",
                "Phone numbers",
                "Photos, audio, or video — members can't upload files",
                "Home addresses or location tracking",
                "Birthdays",
                "Tracking data — there are no third-party trackers, ads, or analytics",
              ].map((item) => (
                <li key={item} className="flex gap-3 rounded-xl bg-card p-3.5 text-[0.9375rem] shadow-xs ring-1 ring-foreground/8">
                  <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-coral-soft text-coral-ink">
                    <X className="size-3" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </PolicySection>

          <PolicySection id="who-sees-what" number={3} title="Who can see what" emoji="busts" tone="sky">
            <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
              <table className="w-full text-left text-[0.9375rem]">
                <caption className="sr-only">Who can see each kind of information</caption>
                <thead className="bg-muted/70 text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3 sm:px-5">
                      Information
                    </th>
                    <th scope="col" className="px-4 py-3 sm:px-5">
                      Who can see it
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {VISIBILITY.map((row) => (
                    <tr key={row.what} className="align-top">
                      <td className="px-4 py-3.5 sm:px-5">{row.what}</td>
                      <td className="w-[38%] px-4 py-3.5 font-semibold sm:px-5">{row.who}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>There are no direct messages between members, and members-only spaces are moderated.</p>
          </PolicySection>

          <PolicySection id="under-13" number={4} title="Students under 13" emoji="people-hugging" tone="berry">
            <p>
              When a student tells us they&apos;re under 13, their account starts with parent permission <strong>pending</strong>. They
              can read and learn right away, but posting and turning in class work stay off until {advisor.name} has the permission
              of a parent or guardian in writing.
            </p>
            <p>
              Parents and guardians can{" "}
              <a href={advisorMailto("Parent permission")}>email {advisor.name}</a> ({advisor.email}) or send a signed note to give
              permission. They can also ask questions, or take the permission back, at any time.
            </p>
          </PolicySection>

          <PolicySection id="cookies-security" number={5} title="Cookies & security" emoji="key" tone="sun">
            <PolicyList
              items={[
                "We only use the cookies needed to keep you signed in. Your light or dark theme choice is saved in your own browser.",
                "So a lost connection doesn't cost you your work, text you're still writing can stay in your own browser until it's saved, for two days at most.",
                "There are no advertising or tracking cookies, and no third-party analytics or scripts.",
                "Online classes and events link to a meeting tool chosen by the teacher. It opens in a new tab and has its own privacy rules. We only show the link to people in the class or signed up for the event.",
                "Connections are encrypted, passwords are hashed, and every action is checked on our server before it happens.",
              ]}
            />
          </PolicySection>

          <PolicySection id="no-ads" number={6} title="No ads, no selling" emoji="hundred" tone="leaf">
            <p>
              There are no ads on {CLUB.name}. We never sell, rent, or share members&apos; personal information, and we only use it to
              run the club.
            </p>
            <p>
              Feedback about the site is also read by an AI coding assistant (GitHub Copilot) that helps maintain {CLUB.name}, so
              bugs get fixed faster. It sees the message, the page and device details attached to it (you can switch these off), and whether you are a
              member, leader, or guest. It is never given your name, username, or account details, so please leave them out of your message. Its replies are labeled as AI, and{" "}
              {advisor.name} can see and hide everything it writes.
            </p>
          </PolicySection>

          <PolicySection id="where-data-lives" number={7} title="Where data is stored" emoji="globe" tone="sky">
            <p>{CLUB.name} is hosted on Microsoft Azure in the United States.</p>
          </PolicySection>

          <PolicySection id="deleting" number={8} title="Keeping & deleting data" emoji="spiral-notepad" tone="grape">
            <p>
              Accounts stay active while a student is part of the club. A parent, guardian, or member can ask {advisor.name} to delete
              an account at any time. Deleting an account permanently removes it, along with its posts, progress, and scores.
            </p>
            <p>
              Members can delete their own posts, too. If someone reported a post, moderators keep a copy of what was reported until
              they&apos;ve decided what to do; then the words are erased.
            </p>
            <p>
              <a href={advisorMailto("Account deletion request")}>Email {advisor.name} to request a deletion</a>.
            </p>
          </PolicySection>

          <PolicySection id="changes" number={9} title="Changes & school review" emoji="memo" tone="coral">
            <p>
              If we change how we handle information, we&apos;ll update this page and the date at the top. The club will review this
              notice with the school.
            </p>
            <p className="text-sm text-muted-foreground">Last updated December 2026</p>
          </PolicySection>

          <div className="flex flex-col gap-4 rounded-2xl bg-midnight p-6 text-paper shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div>
              <p className="font-display text-xl font-semibold">Questions or requests?</p>
              <p className="mt-1 text-[0.9375rem] text-paper/75">
                {advisor.name} is the club {advisor.title.toLowerCase()} for students in grades {grades.min}–{grades.max}. See also our{" "}
                <Link href="/guidelines" className="font-semibold text-sun underline-offset-4 hover:underline">
                  community guidelines
                </Link>
                .
              </p>
            </div>
            <Button asChild className="rounded-full bg-sun text-on-sun hover:bg-sun/85">
              <a href={advisorMailto("Privacy question")}>
                <Mail aria-hidden data-icon="inline-start" />
                Email {advisor.name}
              </a>
            </Button>
          </div>
        </PolicyLayout>
      </Container>
    </>
  );
}
