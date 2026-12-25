import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Container } from "@/components/shared/container";
import { cn } from "@/lib/utils";
import { Before } from "@/modules/guide/components/before";
import { GuideNav } from "@/modules/guide/components/guide-nav";
import { StillStuck } from "@/modules/guide/components/still-stuck";
import { Task } from "@/modules/guide/components/task";
import { findSection, guideHref, neighbors } from "@/modules/guide/service";
import type { GuideChapter, GuideSection } from "@/modules/guide/types";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

type Params = PageProps<"/guide/[chapter]/[section]">["params"];

async function topicOf(params: Params) {
  const { chapter, section } = await params;
  return findSection(chapter, section);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const found = await topicOf(params);
  if (!found) return {};
  const { chapter, section } = found;
  return pageMetadata({ title: `${section.title}: guide for ${chapter.title.toLowerCase()}`, description: section.summary, path: guideHref(chapter.id, section.id) });
}

function Neighbor({ topic, next = false }: { topic: { chapter: GuideChapter; section: GuideSection }; next?: boolean }) {
  const Icon = next ? ArrowRight : ArrowLeft;
  return (
    <Link
      href={guideHref(topic.chapter.id, topic.section.id)}
      className={cn(
        "flex flex-1 items-center gap-3 rounded-2xl bg-card px-5 py-4 shadow-xs ring-1 ring-foreground/8 outline-none transition-shadow hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50",
        next && "flex-row-reverse text-right",
      )}
    >
      <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <span>
        <span className="block text-xs text-muted-foreground">{next ? "Next" : "Previous"}: {topic.chapter.title}</span>
        <span className="block font-semibold">{topic.section.title}</span>
      </span>
    </Link>
  );
}

export default async function GuideTopicPage({ params }: PageProps<"/guide/[chapter]/[section]">) {
  const found = await topicOf(params);
  if (!found) notFound();
  const { chapter, section } = found;
  const { previous, next } = neighbors(chapter.id, section.id);
  return (
    <>
      <SitePageHeader
        size="default"
        breadcrumb={[{ label: "User guide", href: "/guide" }, { label: chapter.title, href: guideHref(chapter.id) }, { label: section.title }]}
        title={section.title}
        description={section.summary}
        emoji={section.emoji}
        tone={section.tone}
      />
      <Container className="grid grid-cols-1 gap-8 py-8 sm:py-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14">
        <GuideNav chapter={chapter} section={section} />
        <div className="min-w-0">
          <Before chapter={chapter} section={section} className="mb-10" />
          <div className="space-y-14 [&>section+section]:border-t [&>section+section]:border-border/80 [&>section+section]:pt-12">
            {section.tasks.map((task) => (
              <Task key={task.id} task={task} />
            ))}
          </div>
          <nav aria-label="More topics" className="mt-16 flex flex-col gap-4 sm:flex-row print:hidden">
            {previous && <Neighbor topic={previous} />}
            {next && <Neighbor topic={next} next />}
          </nav>
          <div className="mt-12">
            <StillStuck chapter={chapter.id} />
          </div>
        </div>
      </Container>
    </>
  );
}
