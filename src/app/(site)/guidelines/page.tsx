import Link from "next/link";
import { Flag, Mail } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { advisorMailto } from "@/modules/site/content";
import { PolicyLayout, PolicyList, PolicySection } from "@/modules/site/components/policy";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

const { advisor } = CLUB;

export const metadata = pageMetadata({
  title: "Community guidelines",
  description: `How ${CLUB.name} members keep the members hub kind, safe, and useful: be kind, protect privacy, share no personal info, report problems — plus how moderation works.`,
  path: "/guidelines",
});

const SECTIONS = [
  { id: "be-kind", title: "Be kind" },
  { id: "respect-privacy", title: "Respect privacy" },
  { id: "no-personal-info", title: "No personal info" },
  { id: "keep-it-appropriate", title: "Keep it appropriate" },
  { id: "report-problems", title: "Report problems" },
  { id: "moderation", title: "How moderation works" },
  { id: "consequences", title: "If guidelines are broken" },
];

export default function GuidelinesPage() {
  return (
    <>
      <SitePageHeader
        eyebrow="Community"
        title="Community guidelines"
        description={`${CLUB.name} is a supportive space. These guidelines keep the members hub kind, safe, and useful for everyone.`}
        emoji="handshake"
        tone="leaf"
      >
        <p className="text-sm text-muted-foreground">Last updated December 2026</p>
      </SitePageHeader>

      <Container className="py-12 sm:py-16">
        <PolicyLayout
          toc={SECTIONS}
          aside={
            <div className="rounded-2xl bg-coral-soft p-5 text-sm ring-1 ring-coral/15">
              <Flag aria-hidden className="size-5 text-coral-ink" />
              <p className="mt-2 font-semibold">See something wrong?</p>
              <p className="mt-1 text-muted-foreground">Use the Report button on the post, or tell {advisor.name} or a club leader.</p>
            </div>
          }
        >
          <div className="relative overflow-hidden rounded-2xl bg-midnight p-6 text-paper shadow-md sm:p-8">
            <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 opacity-60 [--pattern-color:rgb(255_255_255/0.12)]" />
            <div className="relative flex items-start gap-5">
              <Emoji name="sparkling-heart" size={56} decorative className="shrink-0 -rotate-6" />
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-sun uppercase">In short</p>
                <p className="mt-2 font-display text-2xl leading-snug font-semibold tracking-tight sm:text-[1.75rem]">
                  Be kind. Keep personal info private. Speak up when something&apos;s wrong.
                </p>
                <p className="mt-3 text-[0.9375rem] text-paper/75">
                  These guidelines apply to everything you share in the members hub — posts, replies, questions, answers, feedback, and
                  blog drafts.
                </p>
              </div>
            </div>
          </div>

          <PolicySection id="be-kind" number={1} title="Be kind" emoji="sparkling-heart" tone="berry">
            <p>Everyone here is practicing — kindness makes it safe to try.</p>
            <PolicyList
              items={[
                "Treat everyone with respect. Disagree with ideas, not people.",
                "No insults, bullying, harassment, threats, or hate of any kind.",
                "Give feedback that helps: name something that works, then one thing to grow.",
                "Make room for quieter voices and welcome new members.",
              ]}
            />
          </PolicySection>

          <PolicySection id="respect-privacy" number={2} title="Respect privacy" emoji="busts" tone="teal">
            <PolicyList
              items={[
                <>
                  Use your <strong>display name</strong> — first name and last initial is perfect.
                </>,
                "Don't share other members' posts, names, or details outside the members hub.",
                "Never pretend to be someone else or use another person's account.",
                "Keep your password to yourself. If you forget it, the advisor can reset it.",
              ]}
            />
          </PolicySection>

          <PolicySection id="no-personal-info" number={3} title="No personal info" emoji="lock" tone="sky">
            <p>Never post personal information — yours or anyone else&apos;s. That includes:</p>
            <PolicyList
              items={[
                "Full names, home addresses, or phone numbers",
                "Email addresses, social media accounts, or usernames on other apps",
                "Photos of yourself or other people",
                "Details about where someone will be and when",
                "Passwords or invite codes",
              ]}
            />
            <p>The members hub checks posts for things like emails and phone numbers, but it&apos;s up to all of us to keep personal info private.</p>
          </PolicySection>

          <PolicySection id="keep-it-appropriate" number={4} title="Keep it appropriate" emoji="thumbs-up" tone="sun">
            <PolicyList
              items={[
                "Keep posts age-appropriate. If you wouldn't say it in class, don't post it.",
                "No violent, scary, or adult content — and no links to it.",
                "Stay on topic, and keep spam, chain messages, and ads out.",
                "Share your own work. Credit your sources and anyone you quote.",
              ]}
            />
          </PolicySection>

          <PolicySection id="report-problems" number={5} title="Report problems" emoji="triangular-flag" tone="coral">
            <PolicyList
              items={[
                <>
                  Use the <strong>Report</strong> button on any post that breaks these guidelines or makes you uncomfortable.
                </>,
                "Reports go to the club's moderators — the advisor and student leaders.",
                `You can always talk to ${advisor.name} or a club leader in person, too.`,
                "If you ever feel unsafe, tell a trusted adult right away.",
              ]}
            />
          </PolicySection>

          <PolicySection id="moderation" number={6} title="How moderation works" emoji="shield" tone="grape">
            <PolicyList
              items={[
                "A word filter checks new posts for unkind language and personal information.",
                <>
                  Depending on club settings, new posts may wait for a moderator before others can see them. You&apos;ll see{" "}
                  <strong>Awaiting approval</strong> on your own posts until then.
                </>,
                "Moderators can approve, hide, or remove posts. Moderation actions are recorded so they can be reviewed.",
                `Members under 13 can post once ${advisor.name} confirms a parent or guardian's permission.`,
              ]}
            />
          </PolicySection>

          <PolicySection id="consequences" number={7} title="If guidelines are broken" emoji="warning" tone="sun">
            <p>We start with the smallest step that fixes the problem:</p>
            <PolicyList
              items={[
                "A friendly reminder of the guidelines.",
                "The post is hidden or removed.",
                "For serious or repeated problems, the advisor may pause the account for a while or remove it — and may involve families or the school when safety is at stake.",
              ]}
            />
          </PolicySection>

          <div className="flex flex-col gap-4 rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div>
              <p className="font-display text-xl font-semibold">Questions about these guidelines?</p>
              <p className="mt-1 text-[0.9375rem] text-muted-foreground">
                Read the{" "}
                <Link href="/privacy" className="font-medium text-primary underline-offset-4 hover:underline">
                  privacy notice
                </Link>{" "}
                or ask {advisor.name}.
              </p>
            </div>
            <Button asChild className="rounded-full">
              <a href={advisorMailto("Community guidelines question")}>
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
