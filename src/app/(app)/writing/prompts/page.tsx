import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { SearchForm } from "@/components/shared/search-form";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { normalizeSearch, plural } from "@/lib/text";
import { GENRE_META, WRITING_GENRES, type WritingGenre } from "@/modules/writing/constants";
import { PromptsHeader } from "@/modules/writing/components/page-headers";
import { PromptCard } from "@/modules/writing/components/prompt-card";
import { listPrompts, listStartedPrompts, type PromptCard as Prompt } from "@/modules/writing/queries";
import { parseGenre } from "@/modules/writing/service";

export const metadata: Metadata = { title: "Prompts · Writing Lab" };

function promptsHref(genre: WritingGenre | null, q: string): string {
  const params = new URLSearchParams();
  if (genre) params.set("genre", genre);
  if (q) params.set("q", q);
  const query = params.toString();
  return query ? `/writing/prompts?${query}` : "/writing/prompts";
}

function PromptGrid({ prompts, started, showGenre = false }: { prompts: Prompt[]; started: Map<string, string>; showGenre?: boolean }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {prompts.map((prompt) => (
        <li key={prompt.id}>
          <PromptCard prompt={prompt} draftId={started.get(prompt.id)} showGenre={showGenre} />
        </li>
      ))}
    </ul>
  );
}

export default async function PromptsPage({ searchParams }: PageProps<"/writing/prompts">) {
  const user = await requireUser();
  const params = await searchParams;
  const genre = parseGenre(params.genre);
  const q = normalizeSearch(params.q);
  const [{ prompts, counts }, started] = await Promise.all([listPrompts({ genre, q }), listStartedPrompts(user)]);
  // Without a filter, the kinds of writing are chapters. A search or a filter shows one plain list.
  const chapters = !genre && !q;

  return (
    <>
      <PromptsHeader />
      <div className="mb-6 grid gap-3">
        <SearchForm action="/writing/prompts" label="Search prompts" defaultValue={q} keep={{ genre: genre ?? undefined }} className="max-w-xl" />
        <FilterChips
          label="Kinds of writing"
          chips={[
            { label: "All", href: promptsHref(null, q), active: !genre, count: counts.all },
            ...WRITING_GENRES.map((option) => ({
              label: GENRE_META[option].label,
              href: promptsHref(option, q),
              active: genre === option,
              count: counts[option],
            })),
          ]}
        />
        <p role="status" className="text-sm text-muted-foreground">
          {plural(prompts.length, "prompt")}
          {q && <> matching “{q}”</>}
        </p>
      </div>

      {prompts.length === 0 ? (
        <EmptyState
          icon={SearchX}
          tone="berry"
          title="No prompts match"
          description="Try a shorter word or another kind of writing. You can also start with your own idea."
          action={
            <Button asChild variant="outline" size="lg">
              <Link href="/writing/prompts">Show all prompts</Link>
            </Button>
          }
          secondaryAction={
            <Button asChild variant="ghost" size="lg">
              <Link href="/writing/new">Start without a prompt</Link>
            </Button>
          }
        />
      ) : chapters ? (
        <div className="grid gap-12">
          {WRITING_GENRES.filter((option) => counts[option] > 0).map((option, index) => (
            <Section
              key={option}
              id={option}
              chapter={{ number: index + 1, label: plural(counts[option], "prompt"), tone: GENRE_META[option].tone === "ink" ? "coral" : GENRE_META[option].tone }}
              title={GENRE_META[option].label}
              description={GENRE_META[option].description}
            >
              <PromptGrid prompts={prompts.filter((prompt) => prompt.genre === option)} started={started} />
            </Section>
          ))}
        </div>
      ) : (
        <>
          <h2 className="sr-only">{genre ? GENRE_META[genre].label : "Matching prompts"}</h2>
          <PromptGrid prompts={prompts} started={started} showGenre={!genre} />
        </>
      )}
    </>
  );
}
