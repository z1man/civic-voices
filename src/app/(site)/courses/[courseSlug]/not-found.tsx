import Link from "next/link";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

/** Unknown courses, and courses that are not on the public website (Next.js adds `noindex`). */
export default function CourseNotFound() {
  return (
    <Container className="py-16 sm:py-24">
      <EmptyState level={1} size="lg" variant="plain" emoji="compass" title="This course isn't available"
        description="It may be for members only, or the link may have a typo. Members find all their courses after signing in."
        action={<Button asChild className="rounded-full"><Link href="/courses">See all courses</Link></Button>}
        secondaryAction={<Button asChild variant="outline" className="rounded-full"><Link href="/">Go to the home page</Link></Button>} />
    </Container>
  );
}
