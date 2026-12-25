import "server-only";
import { and, count, eq, inArray, like, or } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can, rolesWith } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { award, REWARDS } from "@/lib/economy";
import { checkText } from "@/lib/moderation/filter";
import { CONTENT_STATUSES, type ContentStatus } from "@/lib/moderation/types";
import { assertSameVersion, ContentChangedError } from "@/lib/moderation/version";
import { notify, notifyRoles } from "@/lib/notifications";
import { assertCanReview, assertCanWrite, loadAccount, OWN_POST_MESSAGE, requireAccount } from "./access";
import { BLOG_LIMITS, DEFAULT_COVER, flagLabel, WRITING_LAB_COVER, type BlogPostStatus } from "./constants";
import { blogPosts, type BlogPostRow } from "./schema";
import { hasEnoughToSubmit, isAuthorEditable, readingMinutes, slugify, uniqueSlug } from "./service";
import {
  blogDraftInputSchema,
  postIdSchema,
  postInputSchema,
  publishSchema,
  reviewDecisionSchema,
  staffEditSchema,
  unpublishSchema,
  type BlogDraftInput,
  type PostFields,
} from "./validation";

/**
 * Blog write services. Every function re-validates its input, reloads the acting account (a stale
 * session can't bypass a new ban or consent change) and runs in one transaction. Actions in
 * `actions.ts` add rate limits and cache revalidation; other modules may call these directly.
 */

/** Thrown when the word / personal-info filter flags text that a reviewer is about to make public. */
export class FlaggedContentError extends UserFacingError {
  readonly flags: string[];
  constructor(flags: string[], message: string) {
    super(message);
    this.name = "FlaggedContentError";
    this.flags = flags;
  }
}

const unavailable = () => new UserFacingError("That post isn't available.");

export const SUBMIT_TOO_SHORT = `Write a little more before you submit — at least ${BLOG_LIMITS.submitMinChars} characters.`;

/** The writer changed the post after the reviewer opened it (withdrew, edited and resubmitted). */

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

async function lockPost(tx: Database, id: string): Promise<BlogPostRow | undefined> {
  const [post] = await tx.select().from(blogPosts).where(eq(blogPosts.id, id)).for("update");
  return post;
}

async function ownPost(tx: Database, id: string, actor: SessionUser): Promise<BlogPostRow> {
  const post = await lockPost(tx, id);
  if (!post || post.authorId !== actor.id) throw unavailable();
  return post;
}

function assertEditable(post: BlogPostRow): void {
  if (isAuthorEditable(post.status)) return;
  if (post.status === "in_review") throw new UserFacingError("This post is waiting for review. Withdraw it first if you want to make changes.");
  if (post.status === "published") throw new UserFacingError("Published posts can only be edited by reviewers. Ask a student leader or the advisor.");
  throw new UserFacingError("This post wasn't published, so it can't be edited. You can start a new post anytime.");
}

async function assertDraftRoom(tx: Database, authorId: string): Promise<void> {
  const [row] = await tx
    .select({ value: count() })
    .from(blogPosts)
    .where(and(eq(blogPosts.authorId, authorId), inArray(blogPosts.status, ["draft", "changes_requested"])));
  if (Number(row?.value ?? 0) >= BLOG_LIMITS.openDrafts) {
    throw new UserFacingError(`You have ${BLOG_LIMITS.openDrafts} drafts in progress. Finish or delete one before starting another.`);
  }
}

function screen(fields: Pick<PostFields, "title" | "excerpt" | "body">): string[] {
  return checkText(`${fields.title}\n${fields.excerpt}\n${fields.body}`).flags;
}

/** Column values for the editable fields (+ derived reading time and filter flags). */
function contentValues(fields: PostFields) {
  return {
    title: fields.title,
    excerpt: fields.excerpt,
    body: fields.body,
    coverEmoji: fields.coverEmoji,
    tone: fields.tone,
    tags: fields.tags,
    readingMinutes: readingMinutes(fields.body),
    flags: screen(fields),
  };
}

const flagList = (flags: string[]) => flags.map((flag) => flagLabel(flag).toLowerCase()).join(", ");

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export type SavedPost = { id: string; status: BlogPostStatus; flags: string[] };

// ---------------------------------------------------------------------------------------------
// Authors
// ---------------------------------------------------------------------------------------------

/**
 * Create or update the author's draft. The id comes from the form (new posts get one up front), so a
 * repeated submit updates the same draft instead of creating a second one.
 */
export async function savePostDraft(viewer: Pick<SessionUser, "id">, input: unknown): Promise<SavedPost> {
  const data = validated(postInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    assertCanWrite(actor);
    const existing = await lockPost(tx, data.id);
    const values = contentValues(data);
    if (!existing) {
      await assertDraftRoom(tx, actor.id);
      const [created] = await tx.insert(blogPosts).values({ id: data.id, authorId: actor.id, ...values }).returning();
      return { id: created.id, status: created.status, flags: created.flags };
    }
    if (existing.authorId !== actor.id) throw unavailable();
    assertEditable(existing);
    const [updated] = await tx.update(blogPosts).set({ ...values, updatedAt: new Date() }).where(eq(blogPosts.id, existing.id)).returning();
    return { id: updated.id, status: updated.status, flags: updated.flags };
  });
}

/** Save the latest text and send the post to the reviewers (screened; flags are shown to them). */
export async function submitPost(viewer: Pick<SessionUser, "id">, input: unknown): Promise<SavedPost> {
  const data = validated(postInputSchema, input);
  if (!hasEnoughToSubmit(data.body)) throw new UserFacingError(SUBMIT_TOO_SHORT);
  return db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    assertCanWrite(actor);
    const existing = await lockPost(tx, data.id);
    if (existing && existing.authorId !== actor.id) throw unavailable();
    if (existing) assertEditable(existing);
    else await assertDraftRoom(tx, actor.id);

    const values = contentValues(data);
    // A post a moderator hid or rejected comes back as "pending": the reviewer must take a fresh look.
    const previouslyBlocked = existing?.moderationStatus === "hidden" || existing?.moderationStatus === "rejected";
    const moderationStatus: ContentStatus = values.flags.length > 0 || previouslyBlocked ? "pending" : "published";
    const now = new Date();
    const [post] = existing
      ? await tx
          .update(blogPosts)
          .set({ ...values, status: "in_review", moderationStatus, submittedAt: now, updatedAt: now })
          .where(eq(blogPosts.id, existing.id))
          .returning()
      : await tx
          .insert(blogPosts)
          .values({ id: data.id, authorId: actor.id, ...values, status: "in_review", moderationStatus, submittedAt: now })
          .returning();

    await notifyRoles(
      rolesWith("blog.publish"),
      {
        type: "blog_review",
        title: "A blog post is ready for review",
        body: `“${clip(post.title, 90)}” by ${actor.displayName}`,
        href: `/admin/blog/${post.id}`,
        emoji: "newspaper",
      },
      { db: tx, exceptUserId: actor.id },
    );
    return { id: post.id, status: post.status, flags: post.flags };
  });
}

/** Take a post out of the review queue so the author can keep editing. */
export async function withdrawPost(viewer: Pick<SessionUser, "id">, input: unknown): Promise<void> {
  const id = validated(postIdSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const post = await ownPost(tx, id, actor);
    if (post.status !== "in_review") throw new UserFacingError("Only posts waiting for review can be withdrawn.");
    await tx.update(blogPosts).set({ status: "draft", submittedAt: null, updatedAt: new Date() }).where(eq(blogPosts.id, id));
  });
}

/** Authors delete their own unpublished posts (published ones are taken down by reviewers first). */
export async function deletePost(viewer: Pick<SessionUser, "id">, input: unknown): Promise<void> {
  const id = validated(postIdSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const post = await ownPost(tx, id, actor);
    if (post.status === "published") {
      throw new UserFacingError("This post is live on the blog. Ask a reviewer to take it down first — then you can delete it.");
    }
    await tx.delete(blogPosts).where(eq(blogPosts.id, id));
  });
}

/** The author asks reviewers to unpublish their live post (notifies them once). */
export async function requestTakedown(viewer: Pick<SessionUser, "id">, input: unknown): Promise<{ alreadyRequested: boolean }> {
  const id = validated(postIdSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const post = await ownPost(tx, id, actor);
    if (post.status !== "published") throw new UserFacingError("Only published posts can be taken down.");
    if (post.takedownRequestedAt) return { alreadyRequested: true };
    await tx.update(blogPosts).set({ takedownRequestedAt: new Date(), updatedAt: new Date() }).where(eq(blogPosts.id, id));
    await notifyRoles(
      rolesWith("blog.publish"),
      {
        type: "blog_takedown",
        title: "An author asked to take down their post",
        body: `“${clip(post.title, 90)}”`,
        href: `/admin/blog/${post.id}`,
        emoji: "triangular-flag",
      },
      { db: tx, exceptUserId: actor.id },
    );
    await audit(actor.id, "blog.takedown_requested", { targetType: "blog_post", targetId: id }, { db: tx });
    return { alreadyRequested: false };
  });
}

// ---------------------------------------------------------------------------------------------
// Reviewers (`blog.publish`; student leaders never review their own posts)
// ---------------------------------------------------------------------------------------------

async function pickSlug(tx: Database, title: string, attempt: number): Promise<string> {
  const base = slugify(title) || "post";
  const rows = await tx
    .select({ slug: blogPosts.slug })
    .from(blogPosts)
    .where(or(eq(blogPosts.slug, base), like(blogPosts.slug, `${base}-%`)));
  const slug = uniqueSlug(base, new Set(rows.map((row) => row.slug ?? "")));
  // Lost a race for the same slug: add a short random suffix on the retry.
  return attempt === 0 ? slug : `${slug}-${crypto.randomUUID().slice(0, 6)}`;
}

/** Publish a post that's waiting for review: slug, rewards (once), author notification, audit. */
export async function publishPost(viewer: Pick<SessionUser, "id">, input: unknown): Promise<{ id: string; slug: string }> {
  const data = validated(publishSchema, input);
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await db.transaction(async (tx) => {
        const actor = await requireAccount(viewer, tx);
        const post = await lockPost(tx, data.id);
        if (!post || post.status === "draft") throw unavailable();
        assertCanReview(actor, post);
        if (post.status !== "in_review") {
          throw new UserFacingError(post.status === "published" ? "This post is already published." : "Only posts waiting for review can be published.");
        }
        if (data.version && post.updatedAt.getTime() !== new Date(data.version).getTime()) {
          throw new ContentChangedError();
        }
        if (post.flags.length > 0 && !data.acknowledgeFlags) {
          throw new FlaggedContentError(
            post.flags,
            `The automatic check flagged this post (${flagList(post.flags)}). Read it carefully and confirm before publishing — or ask for changes.`,
          );
        }
        // A writer whose account is paused or waiting for parent permission can't go public.
        const author = await loadAccount(post.authorId, tx);
        if (!author || !can(author, "blog.write")) {
          throw new UserFacingError("This writer's account can't publish right now (it may be paused or waiting for parent permission).");
        }
        const slug = post.slug ?? (await pickSlug(tx, post.title, attempt));
        const now = new Date();
        await tx
          .update(blogPosts)
          .set({
            status: "published",
            moderationStatus: "published",
            slug,
            publishedAt: post.publishedAt ?? now,
            reviewedBy: actor.id,
            reviewedAt: now,
            reviewNote: null,
            updatedAt: now,
          })
          .where(eq(blogPosts.id, post.id));
        await award(post.authorId, REWARDS.blog_published, "blog_published", { refType: "blog_post", refId: post.id, once: true, db: tx });
        await awardBadge(post.authorId, "published-author", { db: tx });
        if (post.authorId !== actor.id) {
          await notify(
            post.authorId,
            {
              type: "blog_published",
              title: "Your post is live on the club blog!",
              body: `“${clip(post.title, 90)}” is now on the public blog. Thanks for sharing your voice.`,
              href: `/blog/${slug}`,
              emoji: "party-popper",
            },
            { db: tx },
          );
        }
        await audit(
          actor.id,
          "blog.published",
          { targetType: "blog_post", targetId: post.id, meta: { slug, flags: post.flags, republished: !!post.publishedAt } },
          { db: tx },
        );
        return { id: post.id, slug };
      });
    } catch (error) {
      if (attempt < 2 && isUniqueViolation(error, "blog_posts_slug")) continue;
      throw error;
    }
  }
}

/** Send a post back with a note ("changes_requested") or decline it ("declined"). */
export async function reviewPost(viewer: Pick<SessionUser, "id">, input: unknown): Promise<{ id: string; status: BlogPostStatus }> {
  const data = validated(reviewDecisionSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const post = await lockPost(tx, data.id);
    if (!post || post.status === "draft") throw unavailable();
    assertCanReview(actor, post);
    if (post.status !== "in_review") throw new UserFacingError("Only posts waiting for review can get a review decision.");
    const now = new Date();
    await tx
      .update(blogPosts)
      .set({ status: data.decision, reviewNote: data.note, reviewedBy: actor.id, reviewedAt: now, updatedAt: now })
      .where(eq(blogPosts.id, post.id));
    if (post.authorId !== actor.id) {
      await notify(
        post.authorId,
        data.decision === "changes_requested"
          ? {
              type: "blog_changes_requested",
              title: "A reviewer suggested changes to your post",
              body: "Open your draft to read their note, then submit it again.",
              href: `/studio/blog/${post.id}`,
              emoji: "memo",
            }
          : {
              type: "blog_declined",
              title: "Your post won't be published this time",
              body: "Open it to read the reviewer's note. Every draft is practice — keep writing!",
              href: `/studio/blog/${post.id}`,
              emoji: "speech-balloon",
            },
        { db: tx },
      );
    }
    await audit(
      actor.id,
      data.decision === "changes_requested" ? "blog.changes_requested" : "blog.declined",
      { targetType: "blog_post", targetId: post.id, meta: { note: data.note.slice(0, 500) } },
      { db: tx },
    );
    return { id: post.id, status: data.decision };
  });
}

/**
 * Take a live post down (slug and first date are kept). Did its writer ask for that? Then it is their private draft again,
 * and reviewers can't open it anymore. Otherwise it goes back to them as "changes requested".
 */
export async function unpublishPost(viewer: Pick<SessionUser, "id">, input: unknown): Promise<{ id: string; slug: string | null; asked: boolean }> {
  const data = validated(unpublishSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const post = await lockPost(tx, data.id);
    if (!post || post.status === "draft") throw unavailable();
    assertCanReview(actor, post);
    if (post.status !== "published") throw new UserFacingError("This post isn't published.");
    const now = new Date();
    const asked = !!post.takedownRequestedAt;
    const back = asked ? "Done, as you asked. It's a private draft in your Blog Studio again." : "It's back in your Blog Studio.";
    await tx
      .update(blogPosts)
      .set({
        status: asked ? "draft" : "changes_requested",
        submittedAt: asked ? null : post.submittedAt,
        reviewNote: data.note || null,
        reviewedBy: actor.id,
        reviewedAt: now,
        takedownRequestedAt: null,
        updatedAt: now,
      })
      .where(eq(blogPosts.id, post.id));
    if (post.authorId !== actor.id) {
      await notify(
        post.authorId,
        {
          type: "blog_unpublished",
          title: "Your post was taken down from the blog",
          body: `${back} ${data.note ? "The reviewer left you a note." : asked ? "" : "Ask a club leader what to change."}`.trim(),
          href: `/studio/blog/${post.id}`,
          emoji: "newspaper",
        },
        { db: tx },
      );
    }
    await audit(
      actor.id,
      "blog.unpublished",
      { targetType: "blog_post", targetId: post.id, meta: { slug: post.slug, note: data.note.slice(0, 500) || undefined, takedownRequested: asked } },
      { db: tx },
    );
    return { id: post.id, slug: post.slug, asked };
  });
}

/** Reviewers polish a live post (the slug stays the same). Flagged edits need an explicit confirmation. */
export async function updatePublishedPost(viewer: Pick<SessionUser, "id">, input: unknown): Promise<{ id: string; slug: string | null }> {
  const data = validated(staffEditSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireAccount(viewer, tx);
    const post = await lockPost(tx, data.id);
    if (!post || post.status === "draft") throw unavailable();
    assertCanReview(actor, post);
    if (post.status !== "published") throw new UserFacingError("Only published posts are edited here. Drafts belong to their writers.");
    const values = contentValues(data);
    if (values.flags.length > 0 && !data.acknowledgeFlags) {
      throw new FlaggedContentError(
        values.flags,
        `The automatic check flagged this edit (${flagList(values.flags)}). Fix it, or confirm it's fine to publish.`,
      );
    }
    await tx.update(blogPosts).set({ ...values, updatedAt: new Date() }).where(eq(blogPosts.id, post.id));
    if (post.authorId !== actor.id) {
      await notify(
        post.authorId,
        {
          type: "blog_edited",
          title: "An editor updated your published post",
          body: `A reviewer made small edits to “${clip(values.title, 80)}”.`,
          href: post.slug ? `/blog/${post.slug}` : `/studio/blog/${post.id}`,
          emoji: "fountain-pen",
        },
        { db: tx },
      );
    }
    await audit(actor.id, "blog.edited", { targetType: "blog_post", targetId: post.id, meta: { slug: post.slug, flags: values.flags } }, { db: tx });
    return { id: post.id, slug: post.slug };
  });
}

/**
 * Moderation-source adapter (`setStatus`): changes only the safety status. Called through
 * `setContentStatus()` (which audits and notifies); re-checks the actor and the no-self-moderation rule.
 */
export async function setPostModerationStatus(id: string, status: ContentStatus, actorId: string, expectedVersion?: string): Promise<{ slug: string | null }> {
  validated(postIdSchema, id);
  validated(z.enum(CONTENT_STATUSES), status);
  return db.transaction(async (tx) => {
    const actor = await loadAccount(actorId, tx);
    if (!actor || !can(actor, "content.moderate")) throw new UserFacingError("Only moderators can do that.");
    const post = await lockPost(tx, id);
    if (!post) throw new UserFacingError("That item no longer exists.");
    if (actor.role !== "admin" && post.authorId === actor.id) throw new UserFacingError(OWN_POST_MESSAGE);
    assertSameVersion(expectedVersion, post.updatedAt.toISOString());
    await tx.update(blogPosts).set({ moderationStatus: status, updatedAt: new Date() }).where(eq(blogPosts.id, id));
    return { slug: post.slug };
  });
}

// ---------------------------------------------------------------------------------------------
// For other modules
// ---------------------------------------------------------------------------------------------

/**
 * Create a private Blog Studio draft for a member — used by the Writing Lab to hand a finished piece
 * to the blog workflow. Checks the author's current `blog.write` permission (consent-pending, banned
 * and guest accounts can't) and the open-draft limit. Unknown topics are dropped. The caller should
 * authorize the request and rate-limit; the author still submits it for review in Blog Studio.
 *
 * ```ts
 * const { href } = await createBlogDraft({ authorId: user.id, title, body, source: "writing_lab", sourceRef: draft.id });
 * redirect(href); // → /studio/blog/<id>
 * ```
 */
export async function createBlogDraft(input: BlogDraftInput, opts: { db?: Database } = {}): Promise<{ id: string; href: string }> {
  const data = validated(blogDraftInputSchema, input);
  const database = opts.db ?? db;
  return database.transaction(async (tx) => {
    const author = await loadAccount(data.authorId, tx);
    assertCanWrite(author);
    await assertDraftRoom(tx, author.id);
    const cover = data.source === "writing_lab" ? WRITING_LAB_COVER : DEFAULT_COVER;
    const values = contentValues({ title: data.title, excerpt: "", body: data.body, coverEmoji: cover.emoji, tone: cover.tone, tags: data.tags });
    const [post] = await tx
      .insert(blogPosts)
      .values({ authorId: author.id, ...values, source: data.source, sourceRef: data.sourceRef ?? null })
      .returning({ id: blogPosts.id });
    return { id: post.id, href: `/studio/blog/${post.id}` };
  });
}
