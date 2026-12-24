/** Structured data for the public course pages. Client-safe; never includes people. */
import { CLUB } from "@/config/club";
import { absoluteUrl } from "@/modules/site/seo";
import { LEVEL_LABELS } from "./constants";
import type { PublicCourse, PublicCourseSummary } from "./public";

const duration = (minutes: number) => `PT${minutes}M`;

/** schema.org Course for one course page. */
export function courseJsonLd(course: PublicCourse): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.summary,
    url: absoluteUrl(`/courses/${course.slug}`),
    inLanguage: "en",
    educationalLevel: LEVEL_LABELS[course.level],
    timeRequired: duration(course.minutes),
    provider: { "@type": "Organization", name: CLUB.name, url: absoluteUrl("/") },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "online", courseWorkload: duration(course.minutes) },
    hasPart: course.lessons.map((lesson) => ({
      "@type": "LearningResource",
      position: lesson.number,
      name: lesson.title,
      description: lesson.summary,
      timeRequired: duration(lesson.minutes),
    })),
  };
}

/** schema.org ItemList for the catalog. */
export function courseListJsonLd(courses: readonly PublicCourseSummary[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: courses.map((course, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: course.title,
      url: absoluteUrl(`/courses/${course.slug}`),
    })),
  };
}
