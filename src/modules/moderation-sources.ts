import type { ModerationSource } from "@/lib/moderation/types";
import { moderationSources as blogSources } from "./blog/moderation";
import { moderationSources as eventsSources } from "./events/moderation";
import { moderationSources as forumSources } from "./forum/moderation";
import { moderationSources as qaSources } from "./qa/moderation";
import { moderationSources as resourcesSources } from "./resources/moderation";
import { moderationSources as speechSources } from "./speech/moderation";
import { moderationSources as writingSources } from "./writing/moderation";
import { moderationSources as yearbookSources } from "./yearbook/moderation";

/** Every moderation source in the app (admin queue + reports). */
export const MODERATION_SOURCES: ModerationSource[] = [
  ...blogSources,
  ...forumSources,
  ...qaSources,
  ...resourcesSources,
  ...eventsSources,
  ...speechSources,
  ...writingSources,
  ...yearbookSources,
];

export function getModerationSource(type: string): ModerationSource | undefined {
  return MODERATION_SOURCES.find((s) => s.type === type);
}
