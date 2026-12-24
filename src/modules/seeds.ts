import type { SeedFn } from "@/lib/seed/types";
import { seed as learnSeed } from "./learn/seed";
import { seed as practiceSeed } from "./practice/seed";
import { seed as liveSeed } from "./live/seed";
import { seed as meetingsSeed } from "./meetings/seed";
import { seed as blogSeed } from "./blog/seed";
import { seed as forumSeed } from "./forum/seed";
import { seed as qaSeed } from "./qa/seed";
import { seed as speechSeed } from "./speech/seed";
import { seed as writingSeed } from "./writing/seed";
import { seed as volunteerSeed } from "./volunteer/seed";
import { seed as yearbookSeed } from "./yearbook/seed";
import { seed as farmSeed } from "./farm/seed";
import { seed as kitchenSeed } from "./kitchen/seed";
import { seed as arcadeSeed } from "./arcade/seed";
import { seed as hubSeed } from "./hub/seed";
import { seed as feedbackSeed } from "./feedback/seed";
import { seed as announcementsSeed } from "./announcements/seed";
import { seed as classesSeed } from "./classes/seed";
import { seed as eventsSeed } from "./events/seed";
import { seed as resourcesSeed } from "./resources/seed";

/** Module seeds in dependency order (learn/practice before live, etc.). */
export const MODULE_SEEDS: { module: string; seed: SeedFn }[] = [
  { module: "learn", seed: learnSeed },
  { module: "practice", seed: practiceSeed },
  { module: "live", seed: liveSeed },
  { module: "meetings", seed: meetingsSeed },
  { module: "blog", seed: blogSeed },
  { module: "forum", seed: forumSeed },
  { module: "qa", seed: qaSeed },
  { module: "speech", seed: speechSeed },
  { module: "writing", seed: writingSeed },
  { module: "volunteer", seed: volunteerSeed },
  { module: "yearbook", seed: yearbookSeed },
  { module: "farm", seed: farmSeed },
  { module: "kitchen", seed: kitchenSeed },
  { module: "arcade", seed: arcadeSeed },
  { module: "hub", seed: hubSeed },
  { module: "feedback", seed: feedbackSeed },
  { module: "resources", seed: resourcesSeed },
  { module: "classes", seed: classesSeed },
  { module: "events", seed: eventsSeed },
  { module: "announcements", seed: announcementsSeed },
];
