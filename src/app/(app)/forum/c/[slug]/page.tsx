import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Megaphone, PenLine } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { ForumPostingNotice } from "@/modules/forum/components/posting-notice";
import { ThreadList } from "@/modules/forum/components/thread-list";
import { getCategory, listCategoryThreads, type ThreadListView } from "@/modules/forum/queries";
import { canStartThreadIn, categoryHref, parsePage, plural } from "@/modules/forum/service";

const VIEWS: { id: ThreadListView; label: string }[] = [
  { id: "all", label: "All discussions" },
  { id: "unanswered", label: "No replies yet" },
  { id: "mine", label: "Started by me" },
];

function parseView(raw: unknown): ThreadListView {
  return raw === "unanswered" || raw === "mine" ? raw : "all";
}

export async function generateMetadata({ params }: PageProps<"/forum/c/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  return { title: category ? `${category.name} · Forum` : "Forum" };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/forum/c/[slug]">) {
  const user = await requireUser();
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const category = await getCategory(slug);
  if (!category) notFound();

  const view = parseView(query.view);
  const { threads, total, page, totalPages } = await listCategoryThreads(user, category.id, { page: parsePage(query.page), view });
  const canStart = canStartThreadIn(user, category);
  // Announcement-style categories are locked by default, so "No replies yet" and "Started by me" only
  // make sense where the viewer can start threads.
  const views = VIEWS.filter((option) => option.id === "all" || (canStart && (option.id === "mine" || !category.staffOnlyThreads)));
  const startButton = canStart ? (
    <Button asChild size="lg">
      <Link href={`/forum/new?category=${category.slug}`}>
        <PenLine aria-hidden data-icon="inline-start" />
        Start a discussion
      </Link>
    </Button>
  ) : null;

  const empty =
    view === "unanswered"
      ? { emoji: "clapping-hands", title: "Every discussion has a reply", description: "Nice teamwork! New questions will show up here." }
      : view === "mine"
        ? { emoji: "writing-hand", title: "You haven't started a discussion here yet", description: "When you do, you'll find it here — including anything still awaiting approval." }
        : category.staffOnlyThreads
          ? { emoji: category.emoji, title: "Nothing posted yet", description: "News from the advisor and student leaders will appear here." }
          : { emoji: category.emoji, title: "No discussions yet", description: "Be the first to start a conversation in this space." };

  return (
    <>
      <PageHeader
        title={category.name}
        description={category.description}
        emoji={category.emoji}
        tone={category.tone}
        breadcrumb={[{ label: "Forum", href: "/forum" }, { label: category.name }]}
        actions={startButton}
      />
      <ForumPostingNotice user={user} />
      {category.staffOnlyThreads && !canStart && (
        <p className="mb-8 flex items-start gap-2.5 rounded-xl bg-coral-soft p-4 text-sm leading-relaxed text-coral-ink">
          <Megaphone aria-hidden className="mt-0.5 size-4 shrink-0" />
          The advisor and student leaders post here. You can read along and react — and when a post opens for replies, join in!
        </p>
      )}

      <Section
        id="discussions"
        title="Discussions"
        description={
          <span role="status">
            {plural(total, view === "all" ? "discussion" : "match", view === "all" ? "discussions" : "matches")}
          </span>
        }
        actions={
          views.length > 1 ? (
            <FilterChips
              label="Filter discussions"
              chips={views.map((option) => ({
                label: option.label,
                href: option.id === "all" ? categoryHref(category.slug) : `${categoryHref(category.slug)}?view=${option.id}`,
                active: option.id === view,
              }))}
            />
          ) : undefined
        }
      >
        {threads.length > 0 ? (
          <>
            <ThreadList threads={threads} label={`Discussions in ${category.name}`} />
            <PaginationLinks
              page={page}
              totalPages={totalPages}
              basePath={categoryHref(category.slug)}
              query={{ view: view === "all" ? undefined : view }}
              label="Discussion pages"
              className="mt-5"
            />
          </>
        ) : (
          <EmptyState
            emoji={empty.emoji}
            tone={category.tone}
            level={3}
            title={empty.title}
            description={empty.description}
            action={view !== "unanswered" ? (startButton ?? undefined) : undefined}
            secondaryAction={
              view !== "all" ? (
                <Button asChild variant="ghost" size="lg">
                  <Link href={categoryHref(category.slug)}>Show all discussions</Link>
                </Button>
              ) : undefined
            }
          />
        )}
      </Section>
    </>
  );
}
