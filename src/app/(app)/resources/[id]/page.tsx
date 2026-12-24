import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { MessageCircleQuestion, Pencil, Unlink } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { PageHeader } from "@/components/shared/page-header";
import { ReportButton } from "@/components/shared/report-button";
import { Section } from "@/components/shared/section";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { extractHeadings, plural, urlHost } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { ExternalLink } from "@/modules/resources/components/external-link";
import { KindIcon, KindTile } from "@/modules/resources/components/kind-icon";
import { HelpfulButton, HelpfulCount, SaveButton } from "@/modules/resources/components/mark-buttons";
import { ResourceGrid, StaffPickMark } from "@/modules/resources/components/resource-card";
import { ResourceSheet, SHEET_ID, SheetContents } from "@/modules/resources/components/resource-sheet";
import { SheetTools } from "@/modules/resources/components/sheet-tools";
import { ArchiveButton, DeleteResourceButton, FeatureButton } from "@/modules/resources/components/staff-buttons";
import { StatusBanner } from "@/modules/resources/components/status-banner";
import { KIND_META, RESOURCE_TYPE, TOPIC_META } from "@/modules/resources/constants";
import { getResource, listCollectionsWith, listRelated, type ResourceDetail } from "@/modules/resources/queries";
import { askHref, displayUrl, libraryHref, monthYear, readingMinutes, reportProblemHref } from "@/modules/resources/service";

const load = cache(async (id: string) => {
  const user = await requireUser();
  return { user, item: await getResource(user, id) };
});

export async function generateMetadata({ params }: PageProps<"/resources/[id]">): Promise<Metadata> {
  const { item } = await load((await params).id);
  return { title: item ? `${item.title} · Resources` : "Resources" };
}

const LABEL = "font-sans text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase";
const TEXT_LINK = "rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

/** A link: what it is, who it's for and a clear way out. */
function VisitCard({ item, url }: { item: ResourceDetail; url: string }) {
  return (
    <section aria-label="About this resource" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
      <h2 className={LABEL}>What it is</h2>
      <p className="mt-1.5 max-w-prose text-base leading-relaxed sm:text-[1.0625rem]">{item.description}</p>
      {item.audience && (
        <>
          <h2 className={`${LABEL} mt-5`}>Who it&apos;s for</h2>
          <p className="mt-1.5 max-w-prose leading-relaxed">{item.audience}</p>
        </>
      )}
      <div className="mt-6 flex flex-col gap-4 rounded-lg bg-muted/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <KindTile kind={item.kind} topic={item.topic} className="size-10" />
          <div className="min-w-0">
            <p className="font-semibold">{urlHost(url)}</p>
            <p className="text-sm break-words text-muted-foreground [overflow-wrap:anywhere]">{displayUrl(url)}</p>
          </div>
        </div>
        <Button asChild size="lg" className="shrink-0 px-4">
          <ExternalLink href={url}>Open {KIND_META[item.kind].label.toLowerCase()}</ExternalLink>
        </Button>
      </div>
      <p className="mt-2.5 text-xs text-muted-foreground">Opens in a new tab. The site isn&apos;t run by Civic Voices, so keep your personal details to yourself.</p>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className={LABEL}>{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function Facts({ item }: { item: ResourceDetail }) {
  const checked = item.verifiedAt ? monthYear(item.verifiedAt) : null;
  return (
    <section aria-labelledby="resource-facts" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
      <h2 id="resource-facts" className="sr-only">Details</h2>
      <dl className="grid gap-4 text-sm">
        {!item.url && item.audience && <Fact label="Who it's for">{item.audience}</Fact>}
        <Fact label={item.author ? "Shared by" : "Source"}>
          {item.author ? <UserChip user={item.author} size="sm" showRole /> : item.url ? "Picked by the club" : "Written by the club"}
        </Fact>
        {item.url && checked && <Fact label="Link checked">{checked}</Fact>}
        {item.publishedAt && item.author && <Fact label="In the library since">{formatClub(item.publishedAt, "MMM d, yyyy")}</Fact>}
      </dl>
    </section>
  );
}

function StaffTools({ item }: { item: ResourceDetail }) {
  if (!item.staff) return null;
  const { canDecide, version } = item.staff;
  return (
    <section aria-labelledby="resource-staff" className="rounded-xl bg-muted/50 p-5 ring-1 ring-foreground/8">
      <h2 id="resource-staff" className="text-sm font-semibold">Library tools</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {(!item.isOwn || canDecide) && (
          <Button asChild variant="outline">
            <Link href={`/admin/resources/${item.id}`}>
              <Pencil aria-hidden data-icon="inline-start" />
              Edit
            </Link>
          </Button>
        )}
        {item.status === "published" && canDecide && <FeatureButton id={item.id} title={item.title} featured={item.featured} />}
        {item.status === "published" && canDecide && <ArchiveButton id={item.id} title={item.title} version={version} />}
      </div>
      {!canDecide && (
        <p className="mt-3 text-sm text-muted-foreground">You added this one, so another leader or the advisor decides whether it&apos;s approved, featured, or archived.</p>
      )}
    </section>
  );
}

export default async function Page({ params }: PageProps<"/resources/[id]">) {
  const { user, item } = await load((await params).id);
  if (!item) notFound();
  const published = item.status === "published";
  const [related, collections] = await Promise.all([published ? listRelated(user, item) : [], listCollectionsWith(item.id)]);
  const topic = TOPIC_META[item.topic];
  const headings = item.url ? [] : extractHeadings(item.body, 2);

  return (
    <>
      <PageHeader
        size="compact"
        className="print:hidden"
        title={item.title}
        description={item.url ? undefined : item.description}
        emoji={topic.emoji}
        tone={topic.tone}
        breadcrumb={[{ label: "Resources", href: "/resources" }, { label: topic.label, href: libraryHref({ topic: item.topic }) }, { label: item.title }]}
        actions={
          <>
            {published && <SaveButton itemId={item.id} title={item.title} saved={item.saved} />}
            {item.canEdit && (
              <Button asChild variant="outline" size="lg">
                <Link href={`/resources/${item.id}/edit`}>
                  <Pencil aria-hidden data-icon="inline-start" />
                  Edit
                </Link>
              </Button>
            )}
            {(item.isOwn || item.isOwnPick) && <DeleteResourceButton id={item.id} title={item.title} published={published} backTo={item.isOwn ? "/resources/shared" : "/admin/resources"} />}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          <Link href={libraryHref({ kind: item.kind })} className={`${TEXT_LINK} inline-flex items-center gap-1.5`}>
            <KindIcon kind={item.kind} />
            {KIND_META[item.kind].label}
          </Link>
          <Link href={libraryHref({ topic: item.topic })} className={TEXT_LINK}>{topic.label}</Link>
          {!item.url && item.kind === "guide" && <span>{plural(readingMinutes(item.body), "minute")} to read</span>}
          {item.featured && <StaffPickMark />}
        </div>
      </PageHeader>

      <StatusBanner item={item} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start print:block">
        <div className="min-w-0">
          {item.url ? (
            <VisitCard item={item} url={item.url} />
          ) : (
            <>
              <div className="mb-4 print:hidden">
                <SheetTools sheetId={SHEET_ID} title={item.title} />
              </div>
              <SheetContents headings={headings} variant="inline" />
              <ResourceSheet item={item} />
            </>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
            {item.canMarkHelpful ? (
              <HelpfulButton itemId={item.id} count={item.helpfulCount} pressed={item.markedHelpful} />
            ) : (
              published && <HelpfulCount count={item.helpfulCount} className="px-1" />
            )}
            {item.author && !item.isOwn && published && <ReportButton targetType={RESOURCE_TYPE} targetId={item.id} noun="resource" className="ml-auto h-10" />}
          </div>
        </div>

        <aside aria-label="About this resource" className="grid gap-4 lg:sticky lg:top-20 print:hidden">
          <SheetContents headings={headings} variant="aside" />
          <Facts item={item} />
          {collections.length > 0 && (
            <section aria-labelledby="resource-collections" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
              <h2 id="resource-collections" className={LABEL}>{collections.length === 1 ? "Part of a collection" : "Part of these collections"}</h2>
              <ul className="mt-2.5 grid gap-1">
                {collections.map((collection) => (
                  <li key={collection.slug}>
                    <Link
                      href={`/resources/collections/${collection.slug}`}
                      className="-mx-2 flex min-h-10 items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <Emoji name={collection.emoji} size={22} decorative />
                      {collection.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {published && (can(user, "content.post") || can(user, "feedback.submit")) && (
            <div className="grid gap-1">
              {can(user, "content.post") && (
                <Button asChild variant="ghost" className="justify-start text-muted-foreground">
                  <Link href={askHref(item)}>
                    <MessageCircleQuestion aria-hidden data-icon="inline-start" />
                    Ask about this
                  </Link>
                </Button>
              )}
              {can(user, "feedback.submit") && (
                <Button asChild variant="ghost" className="justify-start text-muted-foreground">
                  <Link href={reportProblemHref(item.id)}>
                    <Unlink aria-hidden data-icon="inline-start" />
                    {item.url ? "Tell us about a broken link" : "Tell us about a mistake"}
                  </Link>
                </Button>
              )}
            </div>
          )}
          <StaffTools item={item} />
        </aside>
      </div>

      {related.length > 0 && (
        <Section id="related" title={`More on ${topic.label.toLowerCase()}`} className="mt-12 print:hidden">
          <ResourceGrid items={related} />
        </Section>
      )}
    </>
  );
}
