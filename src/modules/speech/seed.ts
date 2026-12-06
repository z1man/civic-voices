import "server-only";
import type { SeedContext } from "@/lib/seed/types";
import { EVALUATION_RUBRIC, SPEECH_TYPES, TABLE_TOPICS } from "./content";

/** The original content is bundled from JSON. Never fabricate private student progress. */
export async function seed({ log }: SeedContext): Promise<void> {
  log(`${SPEECH_TYPES.length} timing presets, ${TABLE_TOPICS.length} Table Topics, ${EVALUATION_RUBRIC.criteria.length} rubric criteria ready (file-backed).`);
}
