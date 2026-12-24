import type { SessionUser } from "@/lib/auth/types";
import type { WritingGenre } from "../constants";
import { askForFeedback, createDraft, saveDraft } from "../mutations";

/** 40 words: enough to share. */
export const BODY = "Our park needs more shade before next summer. ".repeat(5).trim();

/** `editor` and `number`: the tab that wrote it, and its latest save. */
export type Piece = { id: string; revision: number; editor: string; number: number };

/** A saved draft with a title and enough text to share. */
export async function writePiece(author: SessionUser, text: { title?: string; body?: string; genre?: WritingGenre } = {}): Promise<Piece> {
  const editor = crypto.randomUUID();
  const { id } = await createDraft(author, { id: crypto.randomUUID(), genre: text.genre ?? "persuasive" });
  const saved = await saveDraft(author, {
    id,
    editor,
    number: 1,
    revision: 1,
    title: text.title ?? "Shade for our park",
    body: text.body ?? BODY,
    genre: text.genre ?? "persuasive",
    wordTarget: null,
  });
  return { id, revision: saved.revision, editor, number: 1 };
}

/** Change the working text (as the same tab). */
export async function edit(
  author: SessionUser,
  piece: Piece,
  text: { title?: string; body?: string; genre?: WritingGenre; wordTarget?: number },
): Promise<Piece> {
  const number = piece.number + 1;
  const saved = await saveDraft(author, {
    id: piece.id,
    editor: piece.editor,
    number,
    revision: piece.revision,
    title: text.title ?? "Shade for our park",
    body: text.body ?? BODY,
    genre: text.genre ?? "persuasive",
    wordTarget: text.wordTarget ?? null,
  });
  return { ...piece, number, revision: saved.revision };
}

export async function sharePiece(author: SessionUser, text: Parameters<typeof writePiece>[1] = {}, focus = "Is my point clear?") {
  const piece = await writePiece(author, text);
  const shared = await askForFeedback(author, { id: piece.id, revision: piece.revision, focus });
  return { ...piece, ...shared };
}

export const review = (draftId: string, version = 1, changes: Partial<Record<"glow" | "grow" | "question", string>> = {}) => ({
  draftId,
  version,
  glow: "The first line made me see the park right away.",
  grow: "Try adding one number, like how hot the slide gets.",
  question: "Who would plant and water the new trees?",
  ...changes,
});
