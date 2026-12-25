import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/shared/container";
import { PrintButton } from "@/components/shared/print-button";
import { INK_ON_PAPER } from "@/components/shared/print-styles";
import { WebAddress } from "@/components/shared/web-address";
import { CLUB } from "@/config/club";
import { typedOrigin } from "@/lib/site-address";
import { Before } from "@/modules/guide/components/before";
import { Task } from "@/modules/guide/components/task";
import { findChapter, guideHref } from "@/modules/guide/service";
import { SITE_URL } from "@/modules/site/seo";

export async function generateMetadata({ params }: PageProps<"/guide/[chapter]/print">): Promise<Metadata> {
  const chapter = findChapter((await params).chapter);
  return { title: chapter ? `${CLUB.name} guide: ${chapter.title}` : "User guide", robots: { index: false } };
}

const PRINT_CSS = `
@media print {
  @page { margin: 0.6in; }${INK_ON_PAPER}
  .skip-link { display: none !important; }
  .guide-print { font-size: 11pt; }
  .guide-print figure img { max-height: 5.5in; width: auto !important; margin: 0 auto; }
  .guide-topic { break-before: page; }
}`;

/** The whole chapter on one page, to print or save as a PDF. */
export default async function GuidePrintPage({ params }: PageProps<"/guide/[chapter]/print">) {
  const chapter = findChapter((await params).chapter);
  if (!chapter) notFound();
  return (
    <Container size="sm" className="guide-print py-8 sm:py-12 print:max-w-none print:p-0">
      <style>{PRINT_CSS}</style>
      <div className="mb-10 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={guideHref(chapter.id)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline">
          <ArrowLeft aria-hidden className="size-4" />
          Back to the guide
        </Link>
        <PrintButton label="Print or save as PDF" size="lg" className="rounded-full" />
      </div>
      <header>
        <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">{CLUB.name} · User guide</p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">{chapter.title}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{chapter.summary}</p>
        <p className="mt-2 text-sm text-muted-foreground">On the web: <WebAddress>{typedOrigin(SITE_URL) + guideHref(chapter.id)}</WebAddress></p>
      </header>
      <nav aria-label="Contents" className="mt-8">
        <h2 className="font-display text-xl font-semibold">Contents</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-8">
          {chapter.sections.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`} className="underline-offset-4 hover:underline">
                {section.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <Before chapter={chapter} className="mt-8" />
      {chapter.sections.map((section, index) => (
        <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="guide-topic mt-16 scroll-mt-20 print:mt-0">
          <h2 id={`${section.id}-title`} className="border-b border-border pb-3 font-display text-3xl font-semibold tracking-tight">
            {index + 1}. {section.title}
          </h2>
          <p className="mt-3 text-muted-foreground">{section.summary}</p>
          <Before section={section} className="mt-5" />
          <div className="mt-8 space-y-10">
            {section.tasks.map((task) => (
              <Task key={task.id} task={task} heading="h3" still />
            ))}
          </div>
        </section>
      ))}
    </Container>
  );
}
