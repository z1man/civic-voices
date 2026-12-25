import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { SearchForm } from "@/components/shared/search-form";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { parseSearchQuery } from "@/lib/search/types";
import { plural } from "@/lib/text";
import { CollectionCard } from "@/modules/resources/components/collection-card";
import { KindChips, PicksSwitch, SortLinks, TopicChips } from "@/modules/resources/components/library-filters";
import { LibraryHeader, ShareButton } from "@/modules/resources/components/library-header";
import { ResourceCard, ResourceGrid } from "@/modules/resources/components/resource-card";
import { SharingNotice } from "@/modules/resources/components/sharing-notice";
import { KIND_META, TOPIC_META } from "@/modules/resources/constants";
import { listCollections, listLibrary, listStaffPicks, type Library } from "@/modules/resources/queries";
import { isFiltered, libraryHref, parseLibraryParams, type LibraryParams } from "@/modules/resources/service";

export const metadata: Metadata = { title: "Resources" };

/** A row that scrolls sideways on phones and becomes a grid on larger screens. */
const SHELF =
  "relative -mx-4 -my-1 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:my-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:p-0 *:w-[84%] *:shrink-0 *:snap-start sm:*:w-auto";

/** "3 staff picks in Writing matching “op-ed”" */
function summary(library: Library, params: LibraryParams): string {
  const noun = params.kind ? KIND_META[params.kind].label.toLowerCase() : "resource";
  const parts = [plural(library.total, params.picks && !params.kind ? "staff pick" : noun)];
  if (params.picks && params.kind) parts.push("picked by staff");
  if (params.topic) parts.push(`in ${TOPIC_META[params.topic].label}`);
  if (params.q) parts.push(`matching “${params.q}”`);
  const text = parts.join(" ");
  return library.totalPages > 1 ? `${text}, page ${library.page} of ${library.totalPages}` : text;
}

function NoResults({ params, canShare }: { params: LibraryParams; canShare: boolean }) {
  const filtered = isFiltered(params);
  return (
    <EmptyState
      emoji={filtered ? "magnifying-glass" : "books"}
      tone="leaf"
      level={3}
      title={filtered ? "Nothing matches yet" : "The library is empty"}
      description={
        params.q
          ? "Try a different word, or look in all topics and types."
          : filtered
            ? "There's nothing here with these filters. Try another topic or type."
            : "Links, guides, and templates appear here once they're approved."
      }
      action={
        filtered && (
          <Button asChild variant="outline" size="lg">
            <Link href="/resources">Clear filters</Link>
          </Button>
        )
      }
      secondaryAction={canShare && <ShareButton />}
    />
  );
}

export default async function Page({ searchParams }: PageProps<"/resources">) {
  const user = await requireUser();
  const params = parseLibraryParams(await searchParams);
  const filtered = isFiltered(params);
  const discover = !filtered && params.page === 1;
  const [library, collections, picks] = await Promise.all([
    listLibrary(user, params),
    discover ? listCollections() : [],
    discover ? listStaffPicks(user, 4) : [],
  ]);
  const canShare = can(user, "content.post");
  const terms = parseSearchQuery(params.q)?.terms ?? [];

  return (
    <>
      <LibraryHeader
        user={user}
        title="Resources"
        description="Links, guides, and templates for writing, speaking, and understanding how things work. What members share is approved by a club leader or the advisor first."
      />

      <SharingNotice user={user} />

      <div className="grid gap-2.5">
        <SearchForm
          action="/resources"
          label="Search resources"
          defaultValue={params.q}
          keep={{
            topic: params.topic ?? undefined,
            kind: params.kind ?? undefined,
            picks: params.picks ? "1" : undefined,
            sort: params.sort === "newest" ? undefined : params.sort,
          }}
        />
        <TopicChips active={params.topic} counts={library.topicCounts} hrefFor={(topic) => libraryHref({ ...params, topic, page: 1 })} />
      </div>

      {collections.length > 0 && (
        <Section id="collections" title="Collections" description="Short reading lists for one goal, in the order that helps most." className="mt-9 sm:mt-10">
          <ul className={SHELF}>
            {collections.map((collection) => (
              <li key={collection.id} className="min-w-0">
                <CollectionCard collection={collection} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {picks.length > 0 && (
        <Section
          id="staff-picks"
          title="Staff picks"
          className="mt-10 sm:mt-12"
          actions={
            <Button asChild variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground sm:ml-0">
              <Link href={libraryHref({ picks: true })}>
                All staff picks
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          }
        >
          {/* Four fill two columns, three fill the widest layout. */}
          <ul className={`${SHELF} xl:grid-cols-3 xl:[&>li:nth-child(4)]:hidden`}>
            {picks.map((item) => (
              <li key={item.id} className="min-w-0">
                <ResourceCard item={item} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section id="browse" title={filtered ? "Results" : "Browse everything"} className={discover ? "mt-10 sm:mt-12" : "mt-8"}>
        <div className="grid gap-3">
          <KindChips params={params} counts={library.kindCounts} />
          <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <div className="flex flex-wrap items-center gap-x-2">
              <p role="status" className="text-sm text-muted-foreground">
                {summary(library, params)}
              </p>
              {filtered && (
                <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                  <Link href={libraryHref({ sort: params.sort })} scroll={false}>
                    <X aria-hidden data-icon="inline-start" />
                    Clear filters
                  </Link>
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <PicksSwitch params={params} />
              <SortLinks params={params} />
            </div>
          </div>
        </div>
        <div className="mt-3">
          {library.items.length > 0 ? (
            <>
              <ResourceGrid items={library.items} terms={terms} />
              <PaginationLinks
                page={library.page}
                totalPages={library.totalPages}
                href={(page) => libraryHref({ ...params, page })}
                label="Resource pages"
                className="mt-8"
              />
            </>
          ) : (
            <NoResults params={params} canShare={canShare} />
          )}
        </div>
      </Section>
    </>
  );
}
