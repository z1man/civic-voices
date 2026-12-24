import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { cn } from "@/lib/utils";
import { TopicChips } from "@/modules/resources/components/library-filters";
import { LibraryHeader } from "@/modules/resources/components/library-header";
import { ResourceGrid } from "@/modules/resources/components/resource-card";
import { RESOURCE_TOPICS, TOPIC_META, type ResourceTopic } from "@/modules/resources/constants";
import { listSaved } from "@/modules/resources/queries";
import { oneOf } from "@/modules/resources/service";

export const metadata: Metadata = { title: "Saved resources" };

/** Filters show once the list is long enough to need them. */
const FILTER_FROM = 7;

export default async function Page({ searchParams }: PageProps<"/resources/saved">) {
  const user = await requireUser();
  const [saved, query] = await Promise.all([listSaved(user), searchParams]);
  const topic = oneOf(RESOURCE_TOPICS, query.topic);
  const items = topic ? saved.filter((item) => item.topic === topic) : saved;
  const counts = Object.fromEntries([
    ["all", saved.length],
    ...RESOURCE_TOPICS.map((key) => [key, saved.filter((item) => item.topic === key).length]),
  ]) as Record<ResourceTopic | "all", number>;

  return (
    <>
      <LibraryHeader user={user} title="Saved resources" description="Your own shortlist. Only you can see it." />
      {(saved.length >= FILTER_FROM || topic) && (
        <TopicChips active={topic} counts={counts} hrefFor={(key) => (key ? `/resources/saved?topic=${key}` : "/resources/saved")} />
      )}
      {/* Always here, so the focus has somewhere to go when the last card is removed. */}
      <p
        id="saved-summary"
        tabIndex={-1}
        role="status"
        className={cn(
          "mt-2 mb-4 w-fit rounded-sm text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          items.length === 0 && "sr-only",
        )}
      >
        {plural(items.length, "saved resource")}
        {topic && ` in ${TOPIC_META[topic].label}`}
      </p>
      {items.length > 0 ? (
        <ResourceGrid items={items} headingLevel={2} focusAfterRemoval="saved-summary" />
      ) : (
        <EmptyState
          emoji="bookmark"
          tone="leaf"
          title={topic ? `Nothing saved in ${TOPIC_META[topic].label}` : "Nothing saved yet"}
          description={
            topic
              ? "Look at your other topics, or find something new in the library."
              : "Found something you'll want again? Use the bookmark on any card and it shows up here."
          }
          action={
            <Button asChild size="lg">
              <Link href={topic ? `/resources?topic=${topic}` : "/resources"}>Browse the library</Link>
            </Button>
          }
        />
      )}
    </>
  );
}
