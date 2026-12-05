import Link from "next/link";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

export const metadata = pageMetadata({
  title: "Blog",
  description: "News, recaps, and student writing from Civic Voices — coming soon.",
  path: "/blog",
});

/** Interim page until the blog module (M3) ships. */
export default function BlogComingSoonPage() {
  return (
    <>
      <SitePageHeader
        eyebrow="Blog"
        title="Stories from the club"
        description="Meeting recaps, workshop highlights, and writing by Civic Voices members."
        emoji="newspaper"
        tone="ink"
      />
      <Container className="py-12 sm:py-16">
        <EmptyState
          emoji="writing-hand"
          tone="sky"
          size="lg"
          title="Our first posts are on the way"
          description="Members will start publishing after the first meetings of the term. Check back soon!"
          action={
            <Button asChild variant="outline">
              <Link href="/schedule">See the meeting schedule</Link>
            </Button>
          }
        />
      </Container>
    </>
  );
}
