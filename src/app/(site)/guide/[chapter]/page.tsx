import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Printer } from "lucide-react";
import { Container } from "@/components/shared/container";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { StillStuck } from "@/modules/guide/components/still-stuck";
import { findChapter, guideHref } from "@/modules/guide/service";
import type { GuideChapter, GuideSection } from "@/modules/guide/types";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

export async function generateMetadata({ params }: PageProps<"/guide/[chapter]">): Promise<Metadata> {
  const chapter = findChapter((await params).chapter);
  if (!chapter) return {};
  return pageMetadata({ title: `User guide: ${chapter.title}`, description: `${CLUB.name} step by step. ${chapter.summary}`, path: guideHref(chapter.id) });
}

function StartHere({ chapter }: { chapter: GuideChapter }) {
  return (
    <section aria-labelledby="start-title">
      <h2 id="start-title" className="font-display text-3xl font-semibold tracking-tight">
        Start here
      </h2>
      <ol role="list" className={cn("mt-6 grid gap-4 sm:grid-cols-2", chapter.start.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
        {chapter.start.map((item, index) => (
          <li key={item.title} className="relative rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 transition-shadow focus-within:ring-3 focus-within:ring-ring/50 hover:shadow-md">
            <span aria-hidden className="grid size-8 place-items-center rounded-full bg-coral-ink text-sm font-bold text-background">
              {index + 1}
            </span>
            <h3 className="mt-3 font-display text-lg leading-snug font-semibold">
              <Link href={guideHref(chapter.id, item.topic)} className="outline-none after:absolute after:inset-0 after:rounded-2xl">
                {item.title}
              </Link>
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">{item.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Topic({ chapter, section }: { chapter: GuideChapter; section: GuideSection }) {
  return (
    <li className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
      <h3 className="flex items-center gap-3 font-display text-xl leading-tight font-semibold tracking-tight">
        <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tone(section.tone).softBg)}>
          <Emoji name={section.emoji} size={28} decorative />
        </span>
        <Link href={guideHref(chapter.id, section.id)} className="underline-offset-4 hover:underline">
          {section.title}
        </Link>
      </h3>
      <p className="mt-3 text-sm text-muted-foreground">{section.summary}</p>
      <ul className="mt-4 space-y-2">
        {section.tasks.map((task) => (
          <li key={task.id}>
            <Link href={guideHref(chapter.id, `${section.id}#${task.id}`)} className="group/task flex items-start gap-2 text-sm font-medium underline-offset-4 hover:underline">
              <ArrowRight aria-hidden className="mt-0.5 size-4 shrink-0 text-primary transition-transform group-hover/task:translate-x-0.5" />
              {task.title}
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}

export default async function GuideChapterPage({ params }: PageProps<"/guide/[chapter]">) {
  const chapter = findChapter((await params).chapter);
  if (!chapter) notFound();
  return (
    <>
      <SitePageHeader
        size="default"
        breadcrumb={[{ label: "User guide", href: "/guide" }, { label: chapter.title }]}
        title={chapter.title}
        description={chapter.summary}
        emoji={chapter.emoji}
        tone={chapter.tone}
        actions={
          <Button asChild variant="outline" size="lg" className="rounded-full">
            <Link href={`${guideHref(chapter.id)}/print`}>
              <Printer aria-hidden data-icon="inline-start" />
              Print this guide
            </Link>
          </Button>
        }
      />
      <Container className="space-y-16 py-10 sm:py-14">
        <StartHere chapter={chapter} />
        <section aria-labelledby="topics-title">
          <h2 id="topics-title" className="font-display text-3xl font-semibold tracking-tight">
            All topics
          </h2>
          {chapter.id === "leaders" && (
            <p className="mt-2 max-w-2xl text-muted-foreground">
              You&apos;re also a member, so the{" "}
              <Link href={guideHref("students")} className="font-medium text-primary underline underline-offset-4">
                guide for students
              </Link>{" "}
              is for you, too.
            </p>
          )}
          {chapter.id === "advisor" && (
            <p className="mt-2 max-w-2xl text-muted-foreground">
              You can also do everything student leaders do. The{" "}
              <Link href={guideHref("leaders")} className="font-medium text-primary underline underline-offset-4">
                guide for student leaders
              </Link>{" "}
              explains classes, announcements, events, and moderation.
            </p>
          )}
          <ul className="mt-6 grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {chapter.sections.map((section) => (
              <Topic key={section.id} chapter={chapter} section={section} />
            ))}
          </ul>
        </section>
        <StillStuck chapter={chapter.id} />
      </Container>
    </>
  );
}
