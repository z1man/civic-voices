import "server-only";
import type { SearchSource } from "@/lib/search/types";
import { searchSources as announcements } from "@/modules/announcements/search";
import { searchSources as blog } from "@/modules/blog/search";
import { searchSources as classes } from "@/modules/classes/search";
import { searchSources as events } from "@/modules/events/search";
import { searchSources as forum } from "@/modules/forum/search";
import { searchSources as guide } from "@/modules/guide/search";
import { searchSources as hub } from "@/modules/hub/search";
import { searchSources as learn } from "@/modules/learn/search";
import { searchSources as meetings } from "@/modules/meetings/search";
import { searchSources as practice } from "@/modules/practice/search";
import { searchSources as qa } from "@/modules/qa/search";
import { searchSources as resources } from "@/modules/resources/search";
import { searchSources as volunteer } from "@/modules/volunteer/search";
import { searchSources as writing } from "@/modules/writing/search";

/** Every searchable kind of content, in the order the results page shows the groups. */
export const SEARCH_SOURCES: readonly SearchSource[] = [
  ...learn,
  ...classes,
  ...announcements,
  ...events,
  ...resources,
  ...practice,
  ...writing,
  ...qa,
  ...forum,
  ...blog,
  ...meetings,
  ...volunteer,
  ...hub,
  ...guide,
];
