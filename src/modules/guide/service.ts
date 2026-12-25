import type { Role } from "@/lib/auth/types";
import { plainText } from "@/lib/text";
import { CHAPTERS } from "./content";
import type { GuideEntry } from "./match";
import type { ChapterId, GuideChapter, GuideSection } from "./types";

export { CHAPTERS };

/** `topic` is "section" or "section#task". */
export const guideHref = (chapter: ChapterId, topic?: string) => `/guide/${chapter}${topic ? `/${topic}` : ""}`;

export const findChapter = (id: string): GuideChapter | undefined => CHAPTERS.find((chapter) => chapter.id === id);

export function findSection(chapterId: string, sectionId: string): { chapter: GuideChapter; section: GuideSection } | undefined {
  const chapter = findChapter(chapterId);
  const section = chapter?.sections.find((item) => item.id === sectionId);
  return chapter && section ? { chapter, section } : undefined;
}

/** The topics before and after this one, across chapters. */
export function neighbors(chapterId: ChapterId, sectionId: string) {
  const topics = CHAPTERS.flatMap((chapter) => chapter.sections.map((section) => ({ chapter, section })));
  const index = topics.findIndex(({ chapter, section }) => chapter.id === chapterId && section.id === sectionId);
  return { previous: topics[index - 1], next: topics[index + 1] };
}

const CHAPTERS_BY_ROLE: Record<Role, ChapterId[]> = {
  admin: ["advisor", "leaders", "students"],
  leader: ["leaders", "students"],
  member: ["students"],
  alumni: ["students"],
  guest: ["visitors"],
};

/** The chapters that fit a reader, their own first. Someone who isn't signed in starts with the visitors' one. */
export const chaptersFor = (role: Role | undefined): ChapterId[] => (role ? CHAPTERS_BY_ROLE[role] : ["visitors"]);

/** Every task, for searching. */
export function guideEntries(chapters: readonly ChapterId[] = CHAPTERS.map((chapter) => chapter.id)): GuideEntry[] {
  return CHAPTERS.filter((chapter) => chapters.includes(chapter.id)).flatMap((chapter) =>
    chapter.sections.flatMap((section) =>
      section.tasks.map((task) => ({
        href: guideHref(chapter.id, `${section.id}#${task.id}`),
        title: task.title,
        context: `${chapter.title} · ${section.title}`,
        chapter: chapter.id,
        emoji: section.emoji,
        keywords: `${section.title} ${task.keywords ?? ""}`,
        text: plainText([task.intro ?? "", ...(task.steps ?? task.checklist ?? []), task.result ?? "", ...(task.notes ?? [])].join("\n\n")),
      })),
    ),
  );
}

/** All addresses of the guide, for the sitemap. */
export const guidePaths = (): string[] =>
  CHAPTERS.flatMap((chapter) => [guideHref(chapter.id), ...chapter.sections.map((section) => guideHref(chapter.id, section.id))]);
