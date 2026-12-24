import { eq, notInArray, sql } from "drizzle-orm";
import type { SeedContext } from "@/lib/seed/types";
import { PROMPTS } from "./content";
import { writingDrafts, writingPrompts, writingReviews, writingVersions } from "./schema";
import { countWords } from "./service";

// Fixed ids keep the development demo idempotent (valid v4 UUIDs, so the pages resolve).
const DEMO_SHARED_ID = "b3a1f0de-52c4-4d7e-9a86-0c4be7d2f101";
const DEMO_PRIVATE_ID = "b3a1f0de-52c4-4d7e-9a86-0c4be7d2f102";
const DEMO_LEADER_ID = "b3a1f0de-52c4-4d7e-9a86-0c4be7d2f103";
const DAY = 24 * 60 * 60 * 1000;

const DEMO_SHARED = {
  title: "Two Benches and a Tree",
  focus: "Does my opening make you want to keep reading? And is my request clear by the end?",
  body: [
    "The slide in our park is hot enough in July that nobody uses it. The little kids stand in the one strip of shade next to the bathrooms and wait for the sun to move.",
    "Our park needs shade, and it doesn't need much of it: **two benches and one row of trees** along the playground would change who can use the park in summer.",
    "First, shade keeps people safe. Metal and dark rubber get hot fast, and small kids can't always tell before they touch something. Trees cool the air around them and the ground under them.",
    "Second, benches bring families. My grandmother likes walking to the park with us, but she leaves after ten minutes because there is nowhere to sit. When grandparents can stay, kids can stay too.",
    "Some people will say trees are expensive and take years to grow. That's fair. But a tree planted this year is already taller next year, and volunteers could help plant and water them. A bench gives shade a place to be useful from day one.",
    "If you use a park near you, walk through it on a hot afternoon and count the people sitting in the shade. Then tell the city what you saw. That is the kind of detail that helps a parks department decide.",
  ].join("\n\n"),
};

const DEMO_REVIEW = {
  glow: "The first paragraph works really well. I could picture the kids standing in that one strip of shade, and I understood the problem before you named it.",
  grow: "Paragraph 5 answers two objections at once. You could split it, or pick the cost one and give a small example of what volunteers could do.",
  question: "What did you see when you counted people in the shade yourself?",
};

const DEMO_PRIVATE = {
  title: "",
  body: "The library was almost empty when the card fell out of the book.\n\nIt was the old kind, thin and yellow, with a name written in pencil: *M. Okafor, 1987*. On the back, someone had drawn a tiny arrow.",
};

const DEMO_LEADER = {
  title: "How to Run a Five-Minute Icebreaker",
  focus: "Could you run this without asking me anything?",
  body: [
    "This guide helps you start a club meeting with an icebreaker that takes five minutes and needs no supplies.",
    "## Before you start",
    "- Pick one question everyone can answer, such as *What sound means home to you?*\n- Stand where the whole group can see you.\n- Set a timer for five minutes.",
    "## Steps",
    "1. Say the question out loud, twice.\n2. Give everyone 20 quiet seconds to think.\n3. Ask people to share with the person next to them.\n4. After two minutes, invite three volunteers to share with the group.\n5. Thank each person by name, and repeat one detail they said.",
    "## If it goes quiet",
    "Answer the question yourself first. A short, honest answer makes the next person feel safe to try.",
  ].join("\n\n"),
};

/**
 * Production: the prompts. They live in the repository, so a changed prompt is updated in place and a removed one is
 * switched off (drafts keep it). Development also gets a shared piece with feedback, a private draft and a piece to
 * review, from the demo accounts.
 */
export async function seed({ db, env, demo, log }: SeedContext): Promise<void> {
  await db
    .insert(writingPrompts)
    .values(PROMPTS.map((prompt, position) => ({ ...prompt, position, active: true })))
    .onConflictDoUpdate({
      target: writingPrompts.id,
      set: {
        position: sql`excluded.position`,
        title: sql`excluded.title`,
        genre: sql`excluded.genre`,
        prompt: sql`excluded.prompt`,
        wordTarget: sql`excluded.word_target`,
        tips: sql`excluded.tips`,
        active: true,
        updatedAt: sql`now()`,
      },
      setWhere: sql`(writing_prompts.position, writing_prompts.title, writing_prompts.genre, writing_prompts.prompt, writing_prompts.word_target, writing_prompts.tips, writing_prompts.active)
        is distinct from (excluded.position, excluded.title, excluded.genre, excluded.prompt, excluded.word_target, excluded.tips, true)`,
    });
  await db
    .update(writingPrompts)
    .set({ active: false })
    .where(notInArray(writingPrompts.id, PROMPTS.map((prompt) => prompt.id)));
  log(`${PROMPTS.length} writing prompts ready.`);

  if (env !== "development" || !demo.memberId || !demo.leaderId) return;
  const memberId = demo.memberId;
  const leaderId = demo.leaderId;
  const ago = (days: number) => new Date(Date.now() - days * DAY);
  const created = await db.transaction(async (tx) => {
    const [existing] = await tx.select({ id: writingDrafts.id }).from(writingDrafts).where(eq(writingDrafts.id, DEMO_SHARED_ID));
    if (existing) return false;
    const shared = (piece: typeof DEMO_SHARED, days: number) => ({
      title: piece.title,
      body: piece.body,
      wordCount: countWords(piece.body),
      revision: 2,
      stage: "sharing" as const,
      sharedVersion: 1,
      shareStatus: "published" as const,
      sharedAt: ago(days),
      // Demo activity never pays XP: mark it as already rewarded.
      rewardedAt: ago(days),
      createdAt: ago(days + 2),
      updatedAt: ago(days),
    });
    const frozen = (piece: typeof DEMO_SHARED, days: number) => ({
      number: 1,
      title: piece.title,
      body: piece.body,
      wordCount: countWords(piece.body),
      note: "Shared for feedback",
      focus: piece.focus,
      sharedAt: ago(days),
      createdAt: ago(days),
    });
    await tx
      .insert(writingDrafts)
      .values([
        { id: DEMO_SHARED_ID, authorId: memberId, promptId: "wp-001", genre: "persuasive", wordTarget: 400, ...shared(DEMO_SHARED, 3) },
        {
          id: DEMO_PRIVATE_ID,
          authorId: memberId,
          promptId: "wp-010",
          genre: "narrative",
          wordTarget: 600,
          ...DEMO_PRIVATE,
          wordCount: countWords(DEMO_PRIVATE.body),
          createdAt: ago(1),
          updatedAt: ago(1),
        },
        { id: DEMO_LEADER_ID, authorId: leaderId, genre: "technical", wordTarget: 200, ...shared(DEMO_LEADER, 2) },
      ])
      .onConflictDoNothing({ target: writingDrafts.id });
    await tx
      .insert(writingVersions)
      .values([
        { draftId: DEMO_SHARED_ID, genre: "persuasive", ...frozen(DEMO_SHARED, 3) },
        { draftId: DEMO_LEADER_ID, genre: "technical", ...frozen(DEMO_LEADER, 2) },
      ])
      .onConflictDoNothing();
    await tx
      .insert(writingReviews)
      .values({
        draftId: DEMO_SHARED_ID,
        version: 1,
        reviewerId: leaderId,
        ...DEMO_REVIEW,
        status: "published",
        firstPublishedAt: ago(2),
        createdAt: ago(2),
        updatedAt: ago(2),
      })
      .onConflictDoNothing();
    return true;
  });
  log(created ? "Added demo pieces: one shared with feedback, one private, one to review." : "Demo pieces already present.");
}
