import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/session";
import { listPublishedPosts, type PublicPostSummary } from "@/modules/blog/queries";
import { FaqTeaser } from "@/modules/site/components/home/faq-teaser";
import { HomeHero } from "@/modules/site/components/home/hero";
import { HubPreview } from "@/modules/site/components/home/hub-preview";
import { LatestPosts } from "@/modules/site/components/home/latest-posts";
import { MeetingFacts } from "@/modules/site/components/home/meeting-facts";
import { MissionSection } from "@/modules/site/components/home/mission";
import { WhatWeDo } from "@/modules/site/components/home/what-we-do";
import { JoinBand } from "@/modules/site/components/join-band";
import { JsonLd } from "@/modules/site/components/json-ld";
import { PillarsSection } from "@/modules/site/components/pillars-section";
import { SafetyPromise } from "@/modules/site/components/safety-promise";
import { getMeetingSchedule, getNextMeeting } from "@/modules/site/schedule";
import { organizationJsonLd } from "@/modules/site/seo";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/** The public face of the club must render even if the blog can't be reached. */
async function latestPosts(): Promise<PublicPostSummary[]> {
  try {
    return await listPublishedPosts({ limit: 3 });
  } catch (error) {
    console.error("[home] Could not load blog posts", error);
    return [];
  }
}

export default async function HomePage() {
  const now = new Date();
  const [viewer, posts] = await Promise.all([getCurrentUser(), latestPosts()]);
  const schedule = getMeetingSchedule(now);
  const next = getNextMeeting(now);
  const signedIn = Boolean(viewer);

  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <HomeHero next={next} />
      <MissionSection schedule={schedule} />
      <PillarsSection />
      <WhatWeDo />
      <MeetingFacts schedule={schedule} />
      <HubPreview signedIn={signedIn} />
      <LatestPosts posts={posts} />
      <SafetyPromise />
      <FaqTeaser />
      <JoinBand signedIn={signedIn} />
    </>
  );
}
