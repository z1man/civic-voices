import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, PenLine, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { CategoryCard } from "@/modules/forum/components/category-card";
import { ForumGuidelines, ForumSearchForm } from "@/modules/forum/components/forum-aside";
import { ForumPostingNotice } from "@/modules/forum/components/posting-notice";
import { ThreadList } from "@/modules/forum/components/thread-list";
import { countPendingForReview, listCategories, listPostableCategories, listRecentThreads } from "@/modules/forum/queries";
import { plural } from "@/modules/forum/service";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Forum" };

const nav = APP_NAV.find((item) => item.href === "/forum")!;

export default async function ForumPage() {
  const user = await requireUser();
  const [categories, recent, postable, waiting] = await Promise.all([
    listCategories(user),
    listRecentThreads(user, { limit: 6 }),
    listPostableCategories(user),
    countPendingForReview(user),
  ]);
  const startButton =
    postable.length > 0 ? (
      <Button asChild size="lg">
        <Link href="/forum/new">
          <PenLine aria-hidden data-icon="inline-start" />
          Start a discussion
        </Link>
      </Button>
    ) : null;

  return (
    <>
      <PageHeader
        title={nav.label}
        description="Members-only conversations about speaking, writing and our community — kind, curious, and moderated with care."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={startButton}
      />
      <ForumPostingNotice user={user} />
      {waiting > 0 && (
        <div className="mb-8 flex flex-col gap-3 rounded-xl bg-sky-soft p-4 text-sm text-sky-ink sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5">
            <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              <span className="font-semibold">{plural(waiting, "forum post")}</span> {waiting === 1 ? "is" : "are"} waiting for a
              moderator.
            </span>
          </p>
          <Button asChild variant="outline" size="sm" className="w-fit">
            <Link href="/admin/moderation">Open the moderation queue</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <div className="min-w-0 space-y-12">
          <Section id="categories" eyebrow="Browse" title="Categories" description="Pick the space that fits your idea.">
            {categories.length > 0 ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-4">
                {categories.map((category) => (
                  <CategoryCard key={category.id} category={category} />
                ))}
              </div>
            ) : (
              <EmptyState
                emoji="speech-balloon"
                title="The forum is getting ready"
                description="Categories appear here as soon as the club sets them up."
                level={3}
              />
            )}
          </Section>

          <Section
            id="latest"
            eyebrow="Fresh"
            title="Latest discussions"
            actions={
              <Button asChild variant="ghost" size="sm" className="-mr-2 text-muted-foreground hover:text-foreground">
                <Link href="/forum/search">
                  Search the forum
                  <ArrowRight aria-hidden data-icon="inline-end" />
                </Link>
              </Button>
            }
          >
            {recent.length > 0 ? (
              <ThreadList threads={recent} label="Latest discussions" showCategory />
            ) : (
              <EmptyState
                emoji="sparkles"
                tone="sun"
                size="sm"
                level={3}
                title="No discussions yet"
                description="Start the first conversation — kind, curious questions are always welcome."
                action={startButton ?? undefined}
              />
            )}
          </Section>
        </div>

        <div className="grid gap-5 lg:sticky lg:top-24">
          <section aria-labelledby="forum-find-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
            <h2 id="forum-find-title" className="font-display text-lg font-semibold tracking-tight">
              Find a discussion
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Search titles, posts and replies.</p>
            <ForumSearchForm stacked className="mt-4" />
          </section>
          <ForumGuidelines />
        </div>
      </div>
    </>
  );
}
