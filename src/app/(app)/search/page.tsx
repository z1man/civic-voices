import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { HighlightText } from "@/components/shared/highlight-text";
import { PageHeader } from "@/components/shared/page-header";
import { SearchForm } from "@/components/shared/search-form";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { parseSearchQuery, type SearchGroup, type SearchQuery } from "@/lib/search/types";
import { normalizeSearch, plural } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { matchPages } from "@/modules/search/pages";
import { parseSearchType, searchSite } from "@/modules/search/queries";

/** Results per group on the overview, and when one kind is selected. */
const OVERVIEW_LIMIT = 5;
const FOCUSED_LIMIT = 50;

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const q = normalizeSearch((await searchParams).q);
  return { title: q ? `“${q}” · Search` : "Search" };
}

const searchHref = (q: string, type?: string) => `/search?${new URLSearchParams(type ? { q, type } : { q }).toString()}`;

function ResultGroup({ group, query, focused }: { group: SearchGroup; query: SearchQuery; focused: boolean }) {
  const t = tone(group.tone);
  return (
    <Section
      id={`results-${group.type}`}
      title={group.label}
      actions={
        group.hasMore && !focused ? (
          <Button asChild variant="ghost" size="sm">
            <Link href={searchHref(query.phrase, group.type)}>
              Show more
              <span className="sr-only"> {group.label.toLowerCase()}</span>
              <ArrowRight aria-hidden data-icon="inline-end" />
            </Link>
          </Button>
        ) : undefined
      }
    >
      <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
        {group.results.map((result) => (
          <li key={result.id} className="group relative flex items-start gap-4 px-4 py-4 transition-colors hover:bg-muted/50 sm:px-5">
            <span aria-hidden className={cn("mt-0.5 grid size-10 shrink-0 place-items-center rounded-lg", t.softBg)}>
              <Emoji name={result.emoji} size={24} decorative />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[0.9375rem] leading-snug font-semibold tracking-normal [font-family:inherit]">
                <Link
                  href={result.href}
                  className="outline-none after:absolute after:inset-0 focus-visible:after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                >
                  <HighlightText text={result.title} query={query.terms} />
                </Link>
              </h3>
              {result.meta && <p className="mt-0.5 text-xs font-medium text-muted-foreground">{result.meta}</p>}
              {result.excerpt && (
                <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
                  <HighlightText text={result.excerpt} query={query.terms} />
                </p>
              )}
            </div>
            <ArrowUpRight aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </li>
        ))}
      </ul>
    </Section>
  );
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const user = await requireUser();
  const params = await searchParams;
  const text = normalizeSearch(params.q);
  const query = parseSearchQuery(text);
  const type = parseSearchType(params.type);
  // The overview always loads, so the filter chips can say what there is to choose from.
  const [overview, focused] = await Promise.all([
    query ? searchSite(user, query, { limit: OVERVIEW_LIMIT }) : [],
    query && type ? searchSite(user, query, { limit: FOCUSED_LIMIT, type }) : null,
  ]);
  const groups = focused ?? overview;
  const pages = query && !type ? matchPages(user, query, 4) : [];
  const shown = groups.reduce((sum, group) => sum + group.results.length, 0);
  const more = groups.some((group) => group.hasMore);

  return (
    <>
      <PageHeader
        size="compact"
        title="Search"
        description="Lessons, classes, events, discussions, and everything else you can open."
        icon={Search}
        tone="teal"
      >
        <SearchForm action="/search" defaultValue={text} label="Search Civic Voices" className="max-w-2xl" />
      </PageHeader>

      {!query ? (
        <EmptyState
          emoji="compass"
          title={text ? "Type at least two letters" : "What are you looking for?"}
          description="Try a topic like “persuasive”, a class name, or a word from a discussion. Tip: press Ctrl + K (or ⌘ K) to search from any page."
        />
      ) : (
        <>
          <p role="status" className="mb-4 text-sm text-muted-foreground">
            {shown === 0 && pages.length === 0
              ? `Nothing matches “${query.phrase}”.`
              : `${more ? "More than " : ""}${plural(shown + pages.length, "result")} for “${query.phrase}”.`}
          </p>
          {overview.length > 1 && (
            <FilterChips
              label="Filter results"
              className="mb-8"
              chips={[
                { label: "Everything", href: searchHref(query.phrase), active: !type },
                ...overview.map((group) => ({ label: group.label, href: searchHref(query.phrase, group.type), active: group.type === type })),
              ]}
            />
          )}
          {pages.length > 0 && (
            <ul aria-label="Matching pages" className="mb-10 flex flex-wrap gap-2">
              {pages.map((page) => (
                <li key={page.href}>
                  <Button asChild variant="outline" size="lg">
                    <Link href={page.href}>
                      <page.icon aria-hidden data-icon="inline-start" />
                      {page.label}
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {groups.length > 0 ? (
            <div className="space-y-10">
              {groups.map((group) => (
                <ResultGroup key={group.type} group={group} query={query} focused={!!type} />
              ))}
            </div>
          ) : (
            pages.length === 0 && (
              <EmptyState
                emoji="thinking-face"
                title="No matches yet"
                description="Check the spelling, try a shorter word, or ask the club. Someone may know."
                action={
                  <Button asChild>
                    <Link href="/qa/ask">Ask a question</Link>
                  </Button>
                }
                secondaryAction={
                  type ? (
                    <Button asChild variant="outline">
                      <Link href={searchHref(query.phrase)}>Search everything</Link>
                    </Button>
                  ) : undefined
                }
              />
            )
          )}
        </>
      )}
    </>
  );
}
