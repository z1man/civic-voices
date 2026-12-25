import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Flag, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { NoAccess } from "@/modules/admin/components/no-access";
import { BlogFlash } from "@/modules/blog/components/blog-flash";
import { ReviewPostList } from "@/modules/blog/components/review-post-list";
import { REVIEW_FILTERS, type ReviewFilter } from "@/modules/blog/constants";
import { countReviewPosts, isReviewFilter, listReviewPosts } from "@/modules/blog/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Blog review" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/blog")!;

const FILTERS: Record<ReviewFilter, { chip: string; label: string; empty: { title: string; description: string } }> = {
  in_review: {
    chip: "In review",
    label: "Waiting for review",
    empty: { title: "All caught up", description: "No posts are waiting. When a member submits one, you'll get a notification." },
  },
  changes_requested: {
    chip: "Changes requested",
    label: "Changes requested",
    empty: { title: "No posts are waiting on their writers", description: "Posts you send back with a note appear here until they're resubmitted." },
  },
  published: {
    chip: "Published",
    label: "Published",
    empty: { title: "Nothing published yet", description: "Published posts appear here — you can edit or unpublish them anytime." },
  },
  declined: {
    chip: "Not published",
    label: "Not published",
    empty: { title: "No declined posts", description: "Posts you decline stay here so the writer can read your note." },
  },
};

const CHECKLIST = [
  { title: "Kind", text: "Respectful to everyone — no put-downs, even as jokes." },
  { title: "Private", text: "First names or display names only. No addresses, phone numbers, emails, schedules, or photos of people." },
  { title: "Original", text: "The writer's own words, with quotes and sources credited." },
  { title: "Accurate", text: "Facts about the club and our community are correct." },
  { title: "Ready for the public", text: "Anyone on the internet can read it — parents, teachers, and future members." },
];

export default async function BlogReviewPage({ searchParams }: PageProps<"/admin/blog">) {
  const viewer = await requireUser();
  if (!can(viewer, "blog.publish")) return <NoAccess item={nav} />;
  const requested = (await searchParams).status;
  const filter: ReviewFilter = isReviewFilter(requested) ? requested : "in_review";
  const [counts, posts] = await Promise.all([countReviewPosts(viewer), listReviewPosts(viewer, filter)]);
  const copy = FILTERS[filter];

  return (
    <>
      <BlogFlash />
      <PageHeader
        title={nav.label}
        description="Read member posts before they go on the public blog. Publish them, send them back with a kind note, or decline."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <Button asChild variant="outline">
            <Link href="/blog" target="_blank">
              View the public blog
              <ArrowUpRight aria-hidden data-icon="inline-end" />
              <span className="sr-only">(opens in a new tab)</span>
            </Link>
          </Button>
        }
      />

      {counts.takedownRequests > 0 && filter !== "published" && (
        <div role="note" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-coral-soft p-4 text-sm text-coral-ink ring-1 ring-coral/30 ring-inset">
          <p className="flex items-center gap-2 font-medium">
            <Flag aria-hidden className="size-4" />
            {counts.takedownRequests === 1 ? "A writer asked" : `${counts.takedownRequests} writers asked`} to take a published post down.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/blog?status=published">Show published posts</Link>
          </Button>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <section aria-labelledby="review-list-title" className="min-w-0">
          <FilterChips
            label="Review status"
            className="mb-4"
            chips={REVIEW_FILTERS.map((status) => ({
              label: FILTERS[status].chip,
              href: status === "in_review" ? "/admin/blog" : `/admin/blog?status=${status}`,
              active: status === filter,
              count: counts[status],
              attention: (status === "in_review" && counts.actionable > 0) || (status === "published" && counts.takedownRequests > 0),
            }))}
          />
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 id="review-list-title" className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
              {copy.label}
            </h2>
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {posts.length === 1 ? "1 post" : `${posts.length} posts`}
            </p>
          </div>
          {posts.length > 0 ? (
            <ReviewPostList posts={posts} filter={filter} />
          ) : (
            <EmptyState icon={Sparkles} tone="leaf" title={copy.empty.title} description={copy.empty.description} />
          )}
        </section>

        <aside aria-labelledby="review-checklist" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 lg:sticky lg:top-20">
          <h2 id="review-checklist" className="font-display text-lg font-semibold tracking-tight">
            Before you publish
          </h2>
          <ul className="mt-3 grid gap-3 text-sm">
            {CHECKLIST.map((item) => (
              <li key={item.title}>
                <span className="font-semibold">{item.title}.</span> <span className="text-muted-foreground">{item.text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-border/70 pt-4 text-xs text-muted-foreground">
            Student leaders never review their own posts — {CLUB.advisor.name} or another leader will. Every decision is saved in the
            audit log.
          </p>
        </aside>
      </div>
    </>
  );
}
