import "server-only";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { courseSeedSchema, lessonInputSchema, slugSchema } from "./validation";

const SEED_ORDER = [
  "public-speaking-101", "persuasive-writing", "clear-technical-writing",
  "how-local-government-works", "media-literacy", "community-engagement",
  "debate-and-critical-thinking", "interviewing-and-connecting", "negotiation-and-diplomacy", "ai-and-society",
];

async function readLocalFile(directory: string, filename: string) {
  const resolved = await realpath(path.join(directory, filename));
  if (path.dirname(resolved) !== directory || path.basename(resolved) !== filename) {
    throw new Error(`Course content must stay inside its own folder: ${filename}`);
  }
  const info = await stat(resolved);
  if (!info.isFile() || info.size > 128_000) throw new Error(`Invalid course content file: ${filename}`);
  return readFile(resolved, "utf8");
}

export async function loadCourseContent() {
  const root = await realpath(path.join(process.cwd(), "content", "courses"));
  const entries = await readdir(root, { withFileTypes: true });
  const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  if (entries.some((entry) => entry.isSymbolicLink())) throw new Error("Course content cannot contain symbolic links.");
  directories.sort((a, b) => {
    const rank = (name: string) => SEED_ORDER.includes(name) ? SEED_ORDER.indexOf(name) : SEED_ORDER.length;
    return rank(a) - rank(b) || a.localeCompare(b);
  });
  return Promise.all(directories.map(async (name, index) => {
    slugSchema.parse(name);
    const directory = await realpath(path.join(root, name));
    if (path.dirname(directory) !== root) throw new Error(`Course folder is outside the content root: ${name}`);
    const parsed = courseSeedSchema.parse(JSON.parse(await readLocalFile(directory, "course.json")));
    if (parsed.slug !== name) throw new Error(`Course slug must match its folder: ${name}`);
    const { lessons, ...course } = parsed;
    const loadedLessons = await Promise.all(lessons.map(async ({ file, ...lesson }, lessonIndex) => {
      const body = await readLocalFile(directory, file);
      return lessonInputSchema.parse({ ...lesson, body, position: lessonIndex + 1 });
    }));
    return { ...course, position: index + 1, lessons: loadedLessons };
  }));
}
