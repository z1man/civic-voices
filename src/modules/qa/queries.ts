import "server-only";
import { and, arrayContains, asc, count, desc, eq, gt, ilike, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import type { AvatarConfig, Role, SessionUser } from "@/lib/auth/types";
import { canView, visibilityWhere } from "@/lib/moderation";
import type { ContentStatus } from "@/lib/moderation/types";
import { canModerateItem } from "./access";
import { QA_PAGE_SIZE, type QaFilter, type QaTag } from "./constants";
import { qaAnswers, qaQuestions } from "./schema";
import { escapeLike, isAcceptedAnswer, plainExcerpt, sortAnswers, type QaListParams } from "./service";
import { qaIdSchema } from "./validation";

export type QaPerson = { id: string; username: string; displayName: string; avatar: AvatarConfig; role: Role };

const personColumns = { id: user.id, username: user.username, displayName: user.name, avatar: user.avatar, role: user.role };
const toPerson = (row: { id: string; username: string; displayName: string; avatar: unknown; role: Role }): QaPerson => ({
  ...row, avatar: toAvatar(row.avatar),
});

const questionVisible = (viewer: SessionUser) =>
  and(isNull(qaQuestions.deletedAt), visibilityWhere(viewer, { status: qaQuestions.status, authorId: qaQuestions.authorId }));

/** The accepted answer counts only while it is published (a hidden one never shows as "accepted"). */
const hasAcceptedAnswer = sql<boolean>`exists (select 1 from qa_answers a where a.id = ${qaQuestions.acceptedAnswerId} and a.status = 'published')`;
const advisorAnswered = sql<boolean>`exists (select 1 from qa_answers a inner join "user" u on u.id = a.author_id where a.question_id = ${qaQuestions.id} and a.status = 'published' and u.role = 'admin')`;

export type QuestionSummary = {
  id: string;
  title: string;
  excerpt: string;
  tags: QaTag[];
  askAdvisor: boolean;
  status: ContentStatus;
  answerCount: number;
  hasAcceptedAnswer: boolean;
  advisorAnswered: boolean;
  lastActivityAt: Date;
  createdAt: Date;
  author: QaPerson;
};

export type QaCounts = Record<QaFilter, number>;
export type QuestionList = { questions: QuestionSummary[]; total: number; page: number; totalPages: number; counts: QaCounts };

function filterWhere(filter: QaFilter, viewerId: string): SQL | undefined {
  if (filter === "unanswered") return eq(qaQuestions.answerCount, 0);
  if (filter === "answered") return gt(qaQuestions.answerCount, 0);
  if (filter === "mine") return eq(qaQuestions.authorId, viewerId);
  return undefined;
}

/**
 * Questions the viewer may see (published; plus their own and — for moderators — everything not
 * removed), newest activity first, with per-filter counts for the current topic + search.
 */
export async function listQuestions(viewer: SessionUser, params: QaListParams): Promise<QuestionList> {
  const pattern = `%${escapeLike(params.q)}%`;
  const scope = and(
    questionVisible(viewer),
    params.tag ? arrayContains(qaQuestions.tags, [params.tag]) : undefined,
    params.q ? or(ilike(qaQuestions.title, pattern), ilike(qaQuestions.body, pattern)) : undefined,
  );
  const [counts] = await db.select({
    all: count(),
    unanswered: sql<number>`(count(*) filter (where ${qaQuestions.answerCount} = 0))::int`,
    answered: sql<number>`(count(*) filter (where ${qaQuestions.answerCount} > 0))::int`,
    mine: sql<number>`(count(*) filter (where ${qaQuestions.authorId} = ${viewer.id}))::int`,
  }).from(qaQuestions).where(scope);
  const normalized: QaCounts = {
    all: Number(counts?.all ?? 0), unanswered: Number(counts?.unanswered ?? 0),
    answered: Number(counts?.answered ?? 0), mine: Number(counts?.mine ?? 0),
  };
  const total = normalized[params.filter];
  const totalPages = Math.max(1, Math.ceil(total / QA_PAGE_SIZE));
  const page = Math.min(Math.max(1, params.page), totalPages);
  const rows = total === 0 ? [] : await db.select({
    id: qaQuestions.id, title: qaQuestions.title, body: sql<string>`left(${qaQuestions.body}, 600)`,
    tags: qaQuestions.tags, askAdvisor: qaQuestions.askAdvisor, status: qaQuestions.status,
    answerCount: qaQuestions.answerCount, lastActivityAt: qaQuestions.lastActivityAt, createdAt: qaQuestions.createdAt,
    hasAcceptedAnswer, advisorAnswered, author: personColumns,
  }).from(qaQuestions)
    .innerJoin(user, eq(user.id, qaQuestions.authorId))
    .where(and(scope, filterWhere(params.filter, viewer.id)))
    .orderBy(desc(qaQuestions.lastActivityAt), desc(qaQuestions.createdAt), desc(qaQuestions.id))
    .limit(QA_PAGE_SIZE)
    .offset((page - 1) * QA_PAGE_SIZE);
  return {
    questions: rows.map(({ body, author, ...row }) => ({
      ...row, excerpt: plainExcerpt(body), author: toPerson(author),
      hasAcceptedAnswer: Boolean(row.hasAcceptedAnswer), advisorAnswered: Boolean(row.advisorAnswered),
    })),
    total, page, totalPages, counts: normalized,
  };
}

export type AnswerView = {
  id: string;
  body: string;
  status: ContentStatus;
  /** What the safety filter noticed (for moderators, and for the author until it's published). */
  flags: string[];
  createdAt: Date;
  editedAt: Date | null;
  author: QaPerson;
  helpfulCount: number;
  viewerFoundHelpful: boolean;
  isAccepted: boolean;
  isOwn: boolean;
  canVote: boolean;
  canAccept: boolean;
  canModerate: boolean;
};

export type QuestionDetail = {
  id: string;
  title: string;
  body: string;
  tags: QaTag[];
  askAdvisor: boolean;
  status: ContentStatus;
  flags: string[];
  createdAt: Date;
  editedAt: Date | null;
  lastActivityAt: Date;
  /** The author removed it after others answered: no text, answers kept. */
  removed: boolean;
  author: QaPerson;
  isOwn: boolean;
  canEdit: boolean;
  canModerate: boolean;
  /** Viewer may accept/unaccept answers here (the asker, or a moderator). */
  canChooseAnswer: boolean;
  /** Viewer may post an answer now. */
  canAnswer: boolean;
  /** Someone other than the viewer answered (any status) — deleting would keep those answers. */
  answeredByOthers: boolean;
  acceptedAnswerId: string | null;
  answers: AnswerView[];
};

/** What the safety filter noticed is for moderators, and for authors while they can still do something about it. */
const visibleFlags = (item: { status: ContentStatus; flags: string[] }, own: boolean, moderator: boolean) =>
  moderator || (own && item.status !== "published") ? item.flags : [];

/** One question with the answers the viewer may see, sorted accepted → most helpful → oldest. */
export async function getQuestion(viewer: SessionUser, id: string): Promise<QuestionDetail | null> {
  if (!qaIdSchema.safeParse(id).success) return null;
  const [row] = await db.select({
    id: qaQuestions.id, title: qaQuestions.title, body: qaQuestions.body, tags: qaQuestions.tags,
    askAdvisor: qaQuestions.askAdvisor, status: qaQuestions.status, flags: qaQuestions.flags,
    acceptedAnswerId: qaQuestions.acceptedAnswerId, createdAt: qaQuestions.createdAt, editedAt: qaQuestions.editedAt,
    lastActivityAt: qaQuestions.lastActivityAt, deletedAt: qaQuestions.deletedAt, author: personColumns,
    answeredByOthers: sql<boolean>`exists (select 1 from qa_answers a where a.question_id = ${qaQuestions.id} and a.author_id <> ${viewer.id})`,
  }).from(qaQuestions).innerJoin(user, eq(user.id, qaQuestions.authorId)).where(eq(qaQuestions.id, id)).limit(1);
  if (!row || !canView(viewer, { status: row.status, authorId: row.author.id })) return null;

  const answerRows = await db.select({
    id: qaAnswers.id, body: qaAnswers.body, status: qaAnswers.status, flags: qaAnswers.flags,
    createdAt: qaAnswers.createdAt, editedAt: qaAnswers.editedAt, author: personColumns,
    helpfulCount: sql<number>`(select count(*)::int from qa_votes v where v.answer_id = ${qaAnswers.id})`,
    viewerFoundHelpful: sql<boolean>`exists (select 1 from qa_votes v where v.answer_id = ${qaAnswers.id} and v.user_id = ${viewer.id})`,
  }).from(qaAnswers)
    .innerJoin(user, eq(user.id, qaAnswers.authorId))
    .where(and(eq(qaAnswers.questionId, row.id), visibilityWhere(viewer, { status: qaAnswers.status, authorId: qaAnswers.authorId })))
    .orderBy(asc(qaAnswers.createdAt));

  const removed = row.deletedAt !== null;
  const isOwn = row.author.id === viewer.id;
  const canPost = can(viewer, "content.post");
  const moderator = can(viewer, "content.moderate");
  const open = !removed && row.status === "published";
  const canChooseAnswer = open && canPost && (isOwn || moderator);

  const answers = sortAnswers(answerRows.map((answer) => ({
    ...answer, helpfulCount: Number(answer.helpfulCount), viewerFoundHelpful: Boolean(answer.viewerFoundHelpful),
  })), row.acceptedAnswerId).map((answer): AnswerView => {
    const own = answer.author.id === viewer.id;
    const published = answer.status === "published";
    return {
      ...answer,
      flags: visibleFlags(answer, own, moderator),
      author: toPerson(answer.author),
      isAccepted: isAcceptedAnswer(answer, row.acceptedAnswerId),
      isOwn: own,
      canVote: canPost && published && !own,
      canAccept: canChooseAnswer && published && (isOwn || !own),
      canModerate: canModerateItem(viewer, answer.author.id),
    };
  });

  return {
    id: row.id, title: row.title, body: row.body, tags: row.tags, askAdvisor: row.askAdvisor, status: row.status,
    flags: visibleFlags(row, isOwn, moderator), createdAt: row.createdAt, editedAt: row.editedAt, lastActivityAt: row.lastActivityAt,
    removed, author: toPerson(row.author), isOwn, canEdit: isOwn && !removed && canPost,
    canModerate: !removed && canModerateItem(viewer, row.author.id), canChooseAnswer, canAnswer: open && canPost,
    answeredByOthers: Boolean(row.answeredByOthers), acceptedAnswerId: row.acceptedAnswerId, answers,
  };
}

export type QuestionDraft = { id: string; title: string; body: string; tags: QaTag[]; askAdvisor: boolean; status: ContentStatus };

/** The viewer's own question for the edit form (never someone else's, never a removed one). */
export async function getQuestionForEdit(viewer: SessionUser, id: string): Promise<QuestionDraft | null> {
  if (!qaIdSchema.safeParse(id).success) return null;
  const [row] = await db.select({
    id: qaQuestions.id, title: qaQuestions.title, body: qaQuestions.body, tags: qaQuestions.tags,
    askAdvisor: qaQuestions.askAdvisor, status: qaQuestions.status,
  }).from(qaQuestions)
    .where(and(eq(qaQuestions.id, id), eq(qaQuestions.authorId, viewer.id), questionVisible(viewer)))
    .limit(1);
  return row ?? null;
}

export type HelpQuestion = Pick<QuestionSummary, "id" | "title" | "tags" | "askAdvisor" | "createdAt" | "author">;

/** Published, unanswered questions from other members — for the hub's "Questions you could help with". */
export async function listQuestionsToHelp(viewer: SessionUser, limit = 3): Promise<{ questions: HelpQuestion[]; total: number }> {
  const where = and(
    questionVisible(viewer),
    eq(qaQuestions.status, "published"),
    eq(qaQuestions.answerCount, 0),
    ne(qaQuestions.authorId, viewer.id),
  );
  const [[total], rows] = await Promise.all([
    db.select({ value: count() }).from(qaQuestions).where(where),
    db.select({
      id: qaQuestions.id, title: qaQuestions.title, tags: qaQuestions.tags, askAdvisor: qaQuestions.askAdvisor,
      createdAt: qaQuestions.createdAt, author: personColumns,
    }).from(qaQuestions).innerJoin(user, eq(user.id, qaQuestions.authorId)).where(where)
      .orderBy(desc(qaQuestions.createdAt), desc(qaQuestions.id)).limit(Math.min(Math.max(limit, 1), 10)),
  ]);
  return { questions: rows.map((row) => ({ ...row, author: toPerson(row.author) })), total: Number(total?.value ?? 0) };
}
