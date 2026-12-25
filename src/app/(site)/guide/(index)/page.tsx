import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { CLUB } from "@/config/club";
import { getCurrentUser } from "@/lib/auth/session";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { GuideSearch } from "@/modules/guide/components/guide-search";
import { RoleTable } from "@/modules/guide/components/role-table";
import { StillStuck } from "@/modules/guide/components/still-stuck";
import { CHAPTERS, chaptersFor, guideEntries, guideHref } from "@/modules/guide/service";
import type { GuideChapter } from "@/modules/guide/types";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

export const metadata = pageMetadata({
  title: "User guide",
  description: `How to use ${CLUB.name}, step by step and with pictures: for visitors and families, students, student leaders, and the advisor.`,
  path: "/guide",
});

function ChapterCard({ chapter, own }: { chapter: GuideChapter; own: boolean }) {
  const t = tone(chapter.tone);
  return (
    <li className="group/card relative flex flex-col rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 transition-shadow focus-within:ring-3 focus-within:ring-ring/50 hover:shadow-md">
      <div className="flex items-start gap-4">
        <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", t.softBg)}>
          <Emoji name={chapter.emoji} size={36} decorative />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-2xl leading-tight font-semibold tracking-tight">
            <Link href={guideHref(chapter.id)} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
              {chapter.title}
            </Link>
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{chapter.audience}</p>
        </div>
        {own && <span className={cn("ml-auto shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", t.soft)}>Your guide</span>}
      </div>
      <p className="mt-4">{chapter.summary}</p>
      <p className="mt-3 text-sm text-muted-foreground">{chapter.sections.map((section) => section.title).join(" · ")}</p>
      <p aria-hidden className="mt-auto flex items-center gap-1.5 pt-5 text-sm font-semibold text-primary">
        Open the guide
        <ArrowRight className="size-4 transition-transform group-hover/card:translate-x-0.5" />
      </p>
    </li>
  );
}

export default async function GuidePage() {
  const viewer = await getCurrentUser();
  const own = chaptersFor(viewer?.role);
  return (
    <>
      <SitePageHeader
        eyebrow="User guide"
        title={`How to use ${CLUB.name}`}
        description="Short steps with pictures. Search for what you want to do, or open the guide for you."
        emoji="open-book"
        tone="teal"
      >
        <GuideSearch entries={guideEntries()} chapters={own} />
      </SitePageHeader>

      <Container className="space-y-20 py-12 sm:py-16">
        <section aria-labelledby="chapters-title">
          <h2 id="chapters-title" className="font-display text-3xl font-semibold tracking-tight">
            Choose your guide
          </h2>
          <ul className="mt-6 grid gap-5 md:grid-cols-2">
            {CHAPTERS.map((chapter) => (
              <ChapterCard key={chapter.id} chapter={chapter} own={!!viewer && own[0] === chapter.id} />
            ))}
          </ul>
        </section>

        <section aria-labelledby="roles-title">
          <h2 id="roles-title" className="font-display text-3xl font-semibold tracking-tight">
            Who can do what
          </h2>
          <p className="mt-2 mb-6 max-w-2xl text-muted-foreground">
            Your role comes with your invite code, and {CLUB.advisor.name} can change it later. Alumni can do the same as students. Members under 13 can post
            once a parent or guardian has given permission.
          </p>
          <RoleTable />
        </section>

        <StillStuck />
      </Container>
    </>
  );
}
