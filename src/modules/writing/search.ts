import "server-only";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { canReadShared } from "./access";
import { GENRE_META, type WritingStage } from "./constants";
import { openToReaders } from "./queries";
import { writingDrafts, writingPrompts, writingVersions } from "./schema";
import { displayTitle, draftHref, readerHref } from "./service";

const STAGE_LABELS: Record<WritingStage, string> = { drafting: "Draft", sharing: "With readers", finished: "Finished" };

/** The viewer's own pieces. Nobody else's working text is ever searched. */
const myWriting: SearchSource = {
  type: "my_writing",
  label: "Your writing",
  tone: "berry",
  async search(viewer, query, limit) {
    if (!can(viewer, "learn.use")) return [];
    const rows = await db
      .select({
        id: writingDrafts.id,
        title: writingDrafts.title,
        body: writingDrafts.body,
        genre: writingDrafts.genre,
        stage: writingDrafts.stage,
        wordCount: writingDrafts.wordCount,
        updatedAt: writingDrafts.updatedAt,
      })
      .from(writingDrafts)
      .where(and(eq(writingDrafts.authorId, viewer.id), matchesAll(query, [writingDrafts.title, writingDrafts.body])))
      .orderBy(titleRank(writingDrafts.title, query), desc(writingDrafts.updatedAt))
      .limit(limit);
    return rows.map((draft) => ({
      id: draft.id,
      title: displayTitle(draft.title),
      excerpt: matchExcerpt(draft.body, query),
      href: draftHref(draft.id),
      meta: `${STAGE_LABELS[draft.stage]} · ${plural(draft.wordCount, "word")} · ${formatClub(draft.updatedAt, "MMM d")}`,
      emoji: GENRE_META[draft.genre].emoji,
    }));
  },
};

/** Other members' shared pieces: only the frozen version readers can open. */
const sharedDrafts: SearchSource = {
  type: "shared_draft",
  label: "Drafts looking for readers",
  tone: "berry",
  async search(viewer, query, limit) {
    if (!canReadShared(viewer)) return [];
    const rows = await db
      .select({
        id: writingDrafts.id,
        title: writingVersions.title,
        body: writingVersions.body,
        genre: writingVersions.genre,
        wordCount: writingVersions.wordCount,
        authorName: user.name,
      })
      .from(writingDrafts)
      .innerJoin(user, eq(user.id, writingDrafts.authorId))
      .innerJoin(writingVersions, and(eq(writingVersions.draftId, writingDrafts.id), eq(writingVersions.number, writingDrafts.sharedVersion)))
      .where(and(openToReaders(), ne(writingDrafts.authorId, viewer.id), matchesAll(query, [writingVersions.title, writingVersions.body])))
      .orderBy(titleRank(writingVersions.title, query), desc(writingDrafts.sharedAt))
      .limit(limit);
    return rows.map((piece) => ({
      id: piece.id,
      title: piece.title,
      excerpt: matchExcerpt(piece.body, query),
      href: readerHref(piece.id),
      meta: `${piece.authorName} · ${GENRE_META[piece.genre].label} · ${plural(piece.wordCount, "word")}`,
      emoji: GENRE_META[piece.genre].emoji,
    }));
  },
};

const prompts: SearchSource = {
  type: "writing_prompt",
  label: "Writing prompts",
  tone: "berry",
  async search(viewer, query, limit) {
    if (!can(viewer, "learn.use")) return [];
    const rows = await db
      .select({
        id: writingPrompts.id,
        title: writingPrompts.title,
        prompt: writingPrompts.prompt,
        genre: writingPrompts.genre,
        wordTarget: writingPrompts.wordTarget,
      })
      .from(writingPrompts)
      .where(and(eq(writingPrompts.active, true), matchesAll(query, [writingPrompts.title, writingPrompts.prompt])))
      .orderBy(titleRank(writingPrompts.title, query), asc(writingPrompts.position))
      .limit(limit);
    return rows.map((prompt) => ({
      id: prompt.id,
      title: prompt.title,
      excerpt: matchExcerpt(prompt.prompt, query),
      href: `/writing/new?prompt=${prompt.id}`,
      meta: `${GENRE_META[prompt.genre].label} · about ${plural(prompt.wordTarget, "word")}`,
      emoji: GENRE_META[prompt.genre].emoji,
    }));
  },
};

/** Site-search sources for the Writing Lab (see src/modules/search/sources.ts). */
export const searchSources: SearchSource[] = [myWriting, sharedDrafts, prompts];
