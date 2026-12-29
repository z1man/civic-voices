import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/session";
import { listPublicNews } from "@/modules/announcements/queries";
import { listPublishedPosts } from "@/modules/blog/queries";
import { listPublicEvents } from "@/modules/events/public";
import { listPublicCourses } from "@/modules/learn/public";
import { CoursesSection } from "@/modules/site/components/home/courses-section";
import { FaqTeaser } from "@/modules/site/components/home/faq-teaser";
import { HappeningSection } from "@/modules/site/components/home/happening-section";
import { HomeHero } from "@/modules/site/components/home/hero";
import { HubPreview } from "@/modules/site/components/home/hub-preview";
import { LatestPosts } from "@/modules/site/components/home/latest-posts";
import { MeetingFacts } from "@/modules/site/components/home/meeting-facts";
import { MissionSection } from "@/modules/site/components/home/mission";
import { JoinBand } from "@/modules/site/components/join-band";
import { JsonLd } from "@/modules/site/components/json-ld";
import { PillarsSection } from "@/modules/site/components/pillars-section";
import { SafetyPromise } from "@/modules/site/components/safety-promise";
import { TermPlanOverview } from "@/modules/site/components/term-plan";
import { listPublicMeetings } from "@/modules/site/meetings";
import { getMeetingSchedule, getNextMeeting } from "@/modules/site/schedule";
import { organizationJsonLd } from "@/modules/site/seo";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/** The public face of the club must render even when one of its lists can't be read. */
async function orEmpty<T>(name: string, list: Promise<T[]>): Promise<T[]> {
  try {
    return await list;
  } catch (error) {
    console.error(`[home] Could not load ${name}`, error);
    return [];
  }
}

export default async function HomePage() {
  const now = new Date();
  const [viewer, meetings, courses, events, news, posts] = await Promise.all([
    getCurrentUser(),
    listPublicMeetings(now),
    orEmpty("courses", listPublicCourses()),
    orEmpty("events", listPublicEvents({ limit: 3, now })),
    orEmpty("news", listPublicNews({ limit: 3, now })),
    orEmpty("blog posts", listPublishedPosts({ limit: 3 })),
  ]);
  const schedule = getMeetingSchedule(now, meetings);
  const next = getNextMeeting(now, meetings);
  const signedIn = Boolean(viewer);

  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <HomeHero next={next} />
      <MissionSection schedule={schedule} />
      <PillarsSection />
      <TermPlanOverview schedule={schedule} />
      <CoursesSection courses={courses.slice(0, 6)} />
      <HappeningSection events={events} news={news} />
      <MeetingFacts schedule={schedule} />
      <HubPreview signedIn={signedIn} />
      <LatestPosts posts={posts} />
      <SafetyPromise />
      <FaqTeaser />
      <JoinBand signedIn={signedIn} />
    </>
  );
}
