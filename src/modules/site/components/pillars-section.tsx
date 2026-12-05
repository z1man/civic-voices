import { Container } from "@/components/shared/container";
import { PillarRows } from "./pillar-rows";
import { SiteHeading } from "./site-heading";

/** "Three pillars" section: heading plus the editorial pillar rows (home and About). */
export function PillarsSection({ id = "pillars" }: { id?: string }) {
  return (
    <section aria-labelledby={`${id}-title`} id={id}>
      <Container className="py-20 sm:py-28">
        <SiteHeading
          id={`${id}-title`}
          eyebrow="Three pillars"
          title={
            <>
              Write it. Say it. <em className="font-medium">Live it.</em>
            </>
          }
          description="Everything in the club grows from three skills — and they work best together."
        />
        <PillarRows />
      </Container>
    </section>
  );
}
