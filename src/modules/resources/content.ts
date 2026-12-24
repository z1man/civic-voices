import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RESOURCE_LIMITS, type ResourceKind, type ResourceTopic } from "./constants";
import { normalizeUrl } from "./service";
import { libraryContentSchema } from "./validation";

export const LIBRARY_DIR = join("content", "resources");

export type LibraryEntry = {
  key: string;
  kind: ResourceKind;
  topic: ResourceTopic;
  title: string;
  description: string;
  audience: string;
  featured: boolean;
  url: string | null;
  urlKey: string | null;
  body: string;
  verifiedAt: string | null;
};

export type LibraryCollection = ReturnType<typeof libraryContentSchema.parse>["collections"][number];

/**
 * Load and validate the starter library: `library.json` plus the Markdown files in `pages/` for guides and
 * templates. Throws on invalid content, duplicate keys or links, and collections that name an unknown key.
 */
export function loadLibraryContent(directory: string = join(process.cwd(), LIBRARY_DIR)): { resources: LibraryEntry[]; collections: LibraryCollection[] } {
  const parsed = libraryContentSchema.parse(JSON.parse(readFileSync(join(directory, "library.json"), "utf8")));
  const resources = parsed.resources.map((entry): LibraryEntry => {
    const { key, kind, topic, title, description, audience, featured } = entry;
    const common = { key, kind, topic, title, description, audience, featured };
    if ("url" in entry) return { ...common, url: entry.url, urlKey: normalizeUrl(entry.url), body: "", verifiedAt: entry.verifiedAt };
    const body = readFileSync(join(directory, "pages", entry.file), "utf8").replace(/\r\n/g, "\n").trim();
    if (body.length < RESOURCE_LIMITS.bodyMin || body.length > RESOURCE_LIMITS.body) throw new Error(`content/resources/pages/${entry.file} is too short or too long.`);
    return { ...common, url: null, urlKey: null, body, verifiedAt: null };
  });
  const keys = new Set<string>();
  const links = new Set<string>();
  for (const entry of resources) {
    if (keys.has(entry.key)) throw new Error(`Duplicate resource key "${entry.key}" in library.json`);
    if (entry.urlKey && links.has(entry.urlKey)) throw new Error(`Two resources share the link of "${entry.key}" in library.json`);
    keys.add(entry.key);
    if (entry.urlKey) links.add(entry.urlKey);
  }
  const slugs = new Set<string>();
  for (const collection of parsed.collections) {
    if (slugs.has(collection.slug)) throw new Error(`Duplicate collection "${collection.slug}" in library.json`);
    slugs.add(collection.slug);
    if (new Set(collection.items).size !== collection.items.length) throw new Error(`Collection "${collection.slug}" lists a resource twice.`);
    const unknown = collection.items.find((key) => !keys.has(key));
    if (unknown) throw new Error(`Collection "${collection.slug}" names an unknown resource "${unknown}".`);
  }
  return { resources, collections: parsed.collections };
}
