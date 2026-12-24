import type { Metadata } from "next";
import { Plus, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { getSetting } from "@/lib/settings";
import { parsePage } from "@/lib/text";
import { EventsTabs } from "@/modules/events/components/events-tabs";
import { IdeaCard } from "@/modules/events/components/idea-card";
import { IdeaForm } from "@/modules/events/components/idea-form";
import type { IdeaFilter } from "@/modules/events/constants";
import { countIdeas, getIdea, listIdeas } from "@/modules/events/queries";
import { parseIdeaFilter } from "@/modules/events/service";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Event ideas" };

const nav = APP_NAV.find((item) => item.href === "/hub/events")!;

const FILTERS: { filter: IdeaFilter; label: string }[] = [
  { filter: "open", label: "Open for votes" },
  { filter: "planned", label: "Planned" },
  { filter: "declined", label: "Not this time" },
  { filter: "mine", label: "Your ideas" },
];

const EMPTY: Record<IdeaFilter, { title: string; description: string }> = {
  open: { title: "No open ideas right now", description: "Suggest something you'd love to do with the club. Others can say they'd go, too." },
  planned: { title: "Nothing planned from an idea yet", description: "When club leaders turn an idea into an event, you'll find it here." },
  declined: { title: "No answers here", description: "When an idea can't happen, club leaders explain why." },
  mine: { title: "You haven't suggested anything yet", description: "Your ideas show up here, including ones waiting for a moderator." },
};

export default async function EventIdeasPage({ searchParams }: PageProps<"/hub/events/ideas">) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  const linked = typeof query.idea === "string" ? await getIdea(user, query.idea) : null;
  // A link to one idea (from a notification or the moderation queue) opens the list it belongs to.
  const filter: IdeaFilter = linked && query.show === undefined ? linked.outcome : parseIdeaFilter(query.show);
  const [{ ideas, counts, page, totalPages }, { open }, premoderation] = await Promise.all([
    listIdeas(user, { filter, page: parsePage(query.page) }),
    countIdeas(),
    getSetting("premoderation"),
  ]);
  const canVote = can(user, "rewards.earn");
  const canSuggest = can(user, "content.post");
  const reviewed = premoderation && user.role !== "admin" && user.role !== "leader";
  const elsewhere = linked && !ideas.some((idea) => idea.id === linked.id) ? linked : null;

  return (
    <>
      <PageHeader
        title="Event ideas"
        description="Suggest an event, say which ones you'd go to, and see what club leaders planned."
        emoji="light-bulb"
        tone={nav.tone}
        rule={false}
        className="mb-4 sm:mb-6"
        actions={
          canSuggest && (
            // On phones the form sits below the ideas.
            <Button asChild variant="outline" className="lg:hidden">
              <a href="#suggest">
                <Plus aria-hidden data-icon="inline-start" />
                Suggest an event
              </a>
            </Button>
          )
        }
      />
      <EventsTabs openIdeas={open} />

      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-12">
        <section aria-labelledby="ideas-title" className="min-w-0 lg:col-span-8">
          <h2 id="ideas-title" className="sr-only">
            Ideas
          </h2>
          <FilterChips
            label="Which ideas"
            className="mb-5"
            chips={FILTERS.filter((option) => option.filter !== "mine" || canSuggest || counts.mine > 0).map((option) => ({
              label: option.label,
              href: option.filter === "open" ? "/hub/events/ideas" : `/hub/events/ideas?show=${option.filter}`,
              active: filter === option.filter,
              count: counts[option.filter],
            }))}
          />
          {elsewhere && (
            <ul className="mb-4">
              <IdeaCard idea={elsewhere} canVote={canVote} highlight />
            </ul>
          )}
          {ideas.length > 0 ? (
            <ul className="grid gap-4">
              {ideas.map((idea) => (
                <IdeaCard key={idea.id} idea={idea} canVote={canVote} highlight={idea.id === linked?.id} />
              ))}
            </ul>
          ) : (
            !elsewhere && <EmptyState emoji="light-bulb" tone="sun" {...EMPTY[filter]} />
          )}
          <PaginationLinks
            className="mt-6"
            page={page}
            totalPages={totalPages}
            basePath="/hub/events/ideas"
            query={{ show: filter === "open" ? undefined : filter }}
            label="Idea pages"
          />
        </section>

        <aside aria-label="Suggest an event" className="min-w-0 lg:col-span-4">
          <section id="suggest" aria-labelledby="suggest-title" className="scroll-mt-20 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 lg:sticky lg:top-20">
            <h2 id="suggest-title" className="font-display text-lg font-semibold">
              Suggest an event
            </h2>
            {canSuggest ? (
              <div className="mt-4">
                <IdeaForm />
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {user.consentStatus === "pending"
                  ? "You can suggest events once the club advisor confirms your parent's permission. Until then, you can vote for the ideas you like."
                  : "Suggestions come from club members. You're welcome to read along."}
              </p>
            )}
            <p className="mt-4 flex items-start gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden className="mt-px size-3.5 shrink-0" />
              {reviewed ? "A moderator reads your idea before others see it. " : ""}Votes are anonymous: people see how many, never who.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
