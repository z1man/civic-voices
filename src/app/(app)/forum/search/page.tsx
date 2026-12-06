import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { SEARCH_MIN } from "@/modules/forum/constants";
import { CategoryChips } from "@/modules/forum/components/category-chips";
import { ForumSearchForm } from "@/modules/forum/components/forum-aside";
import { ThreadList } from "@/modules/forum/components/thread-list";
import { listAllCategories, searchThreads } from "@/modules/forum/queries";
import { categoryHref, normalizeQuery, parsePage, plural } from "@/modules/forum/service";

export async function generateMetadata({ searchParams }: PageProps<"/forum/search">): Promise<Metadata> {
  const q = normalizeQuery((await searchParams).q);
  return { title: q ? `“${q}” · Forum search` : "Search · Forum" };
}

function searchHref(q: string, category?: string, page?: number): string {
  const params = new URLSearchParams({ q });
  if (category) params.set("category", category);
  if (page && page > 1) params.set("page", String(page));
  return `/forum/search?${params.toString()}`;
}

export default async function SearchPage({ searchParams }: PageProps<"/forum/search">) {
  const user = await requireUser();
  const query = await searchParams;
  const q = normalizeQuery(query.q);
  const categories = await listAllCategories();
  const category = categories.find((item) => item.slug === query.category);
  const ready = q.length >= SEARCH_MIN;
  const search = ready ? await searchThreads(user, q, { page: parsePage(query.page), categoryId: category?.id }) : null;
  const snippets = new Map(search?.results.map((result) => [result.id, { text: result.snippet, source: result.snippetSource }]) ?? []);

  return (
    <>
      <PageHeader
        size="compact"
        title="Search the forum"
        description="Find discussions by a word or phrase in their title, post or replies."
        icon={Search}
        tone="teal"
        breadcrumb={[{ label: "Forum", href: "/forum" }, { label: "Search" }]}
      >
        <ForumSearchForm defaultValue={q} category={category?.slug} autoFocus={!q} className="max-w-2xl" />
      </PageHeader>

      {search ? (
        <Section
          id="results"
          title={`Results for “${q}”`}
          description={
            <span role="status" aria-live="polite">
              {search.total === 0
                ? "No discussions match yet."
                : `${plural(search.total, "discussion")} ${search.total === 1 ? "matches" : "match"}${category ? ` in ${category.name}` : ""}.`}
            </span>
          }
        >
          <CategoryChips
            label="Filter results by category"
            className="mb-4"
            chips={[
              { label: "All categories", href: searchHref(q), active: !category },
              ...categories.map((item) => ({
                label: item.name,
                emoji: item.emoji,
                href: searchHref(q, item.slug),
                active: item.id === category?.id,
              })),
            ]}
          />
          {search.results.length > 0 ? (
            <>
              <ThreadList threads={search.results} label={`Search results for ${q}`} showCategory query={q} snippets={snippets} />
              <PaginationLinks
                page={search.page}
                totalPages={search.totalPages}
                href={(page) => searchHref(q, category?.slug, page)}
                label="Result pages"
                className="mt-5"
              />
            </>
          ) : (
            <EmptyState
              emoji="thinking-face"
              level={3}
              title={`No matches for “${q}”`}
              description="Try a shorter word, check the spelling, or search every category."
              action={
                category ? (
                  <Button asChild variant="outline" size="lg">
                    <Link href={searchHref(q)}>Search all categories</Link>
                  </Button>
                ) : undefined
              }
              secondaryAction={
                <Button asChild variant="ghost" size="lg">
                  <Link href="/forum/new">Start a discussion</Link>
                </Button>
              }
            />
          )}
        </Section>
      ) : (
        <EmptyState
          emoji="compass"
          title={q ? `Type at least ${SEARCH_MIN} characters` : "What are you curious about?"}
          description="Search by a word or phrase — like “debate”, “volunteer” or “nervous”. Only approved posts appear in results."
        >
          <ul aria-label="Browse a category instead" className="flex flex-wrap justify-center gap-2">
            {categories.map((item) => (
              <li key={item.id}>
                <Link
                  href={categoryHref(item.slug)}
                  className="inline-flex h-9 items-center rounded-full bg-card px-3.5 text-sm font-medium text-foreground ring-1 ring-foreground/10 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
        </EmptyState>
      )}
    </>
  );
}
