import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { opportunityContentSchema, type OpportunityContent } from "./validation";

export const OPPORTUNITIES_FILE = join("content", "volunteer", "opportunities.json");

/** Load and validate the verified listings (throws on invalid content or duplicate ids). */
export function loadOpportunityContent(file: string = join(process.cwd(), OPPORTUNITIES_FILE)): OpportunityContent[] {
  const input: unknown = JSON.parse(readFileSync(file, "utf8"));
  const listings = z.array(opportunityContentSchema).parse(input);
  const seen = new Set<string>();
  for (const listing of listings) {
    if (seen.has(listing.id)) throw new Error(`Duplicate volunteer opportunity id "${listing.id}" in ${file}`);
    seen.add(listing.id);
  }
  return listings;
}
