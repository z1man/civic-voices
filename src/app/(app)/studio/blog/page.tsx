import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { StudioPostList } from "@/modules/blog/components/studio-post-list";
import { WorkflowSteps } from "@/modules/blog/components/workflow-steps";
import { WritingNotice } from "@/modules/blog/components/writing-notice";
import { listMyPosts } from "@/modules/blog/queries";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Blog Studio" };

const nav = APP_NAV.find((item) => item.href === "/studio/blog")!;

const IDEAS = [
  "Recap a club meeting in five sentences.",
  "Share one public speaking tip that worked for you.",
  "Explain a local issue you care about — and why.",
  "Pitch a volunteering idea for our community.",
];

function Count({ value }: { value: number }) {
  return <span className="ml-2 align-middle font-sans text-sm font-semibold text-muted-foreground tabular-nums">{value}</span>;
}

export default async function BlogStudioPage() {
  const user = await requireUser();
  const canWrite = can(user, "blog.write");
  const posts = await listMyPosts(user);
  const drafts = posts.filter((post) => post.status === "draft" || post.status === "changes_requested");
  const inReview = posts.filter((post) => post.status === "in_review");
  const published = posts.filter((post) => post.status === "published");
  const declined = posts.filter((post) => post.status === "declined");
  const newPost = canWrite ? (
    <Button asChild size="lg">
      <Link href="/studio/blog/new">
        <Plus aria-hidden data-icon="inline-start" />
        New post
      </Link>
    </Button>
  ) : null;

  return (
    <>
      <PageHeader title={nav.label} description={nav.description} emoji={nav.emoji} tone={nav.tone} actions={newPost} />
      <WritingNotice user={user} />

      {posts.length === 0 ? (
        <EmptyState
          emoji="writing-hand"
          tone="berry"
          size="lg"
          title="Your first post starts here"
          description="Write about a meeting, a workshop, a speech you practiced, or an idea for our community. Reviewers help polish it before it goes on the public blog."
          action={newPost}
          secondaryAction={
            <Button asChild variant="outline" size="lg">
              <Link href="/blog">Read the blog</Link>
            </Button>
          }
        >
          <p className="font-semibold text-foreground">Need an idea?</p>
          <ul className="mt-2 grid gap-1.5 text-left sm:grid-cols-2 sm:gap-x-6">
            {IDEAS.map((idea) => (
              <li key={idea} className="flex items-start gap-2">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-coral" />
                {idea}
              </li>
            ))}
          </ul>
        </EmptyState>
      ) : (
        <div className="grid gap-10">
          {drafts.length > 0 && (
            <Section
              id="drafts"
              title={
                <>
                  Drafts
                  <Count value={drafts.length} />
                </>
              }
              description="Only you can see these until you submit them."
            >
              <StudioPostList posts={drafts} label="Drafts" />
            </Section>
          )}
          {inReview.length > 0 && (
            <Section
              id="in-review"
              title={
                <>
                  Waiting for review
                  <Count value={inReview.length} />
                </>
              }
              description="A student leader or the advisor is reading these. You'll get a notification."
            >
              <StudioPostList posts={inReview} label="Waiting for review" />
            </Section>
          )}
          {published.length > 0 && (
            <Section
              id="published"
              title={
                <>
                  Published
                  <Count value={published.length} />
                </>
              }
              description="Live on the public blog with your display name."
            >
              <StudioPostList posts={published} label="Published" />
            </Section>
          )}
          {declined.length > 0 && (
            <Section
              id="not-published"
              title={
                <>
                  Not published
                  <Count value={declined.length} />
                </>
              }
              description="Read the reviewer's note — every draft is practice."
            >
              <StudioPostList posts={declined} label="Not published" />
            </Section>
          )}
        </div>
      )}

      <Section
        id="how-it-works"
        className="mt-12"
        eyebrow="How it works"
        title="From draft to the club blog"
        description="Your writing is reviewed before anyone outside the club can read it. The public blog shows your display name only — never your username."
      >
        <WorkflowSteps />
      </Section>
    </>
  );
}
