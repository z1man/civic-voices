/**
 * The user guide, carried out in a browser. One `walk` per task of src/modules/guide/content: it does what the steps say,
 * in the same order and with the same words, checks the result, and takes the picture on the way. So a guide whose walks
 * pass describes the site as it is. `npm run guide` runs them; see src/modules/guide/README.md.
 */
import path from "node:path";
import { expect, test as base, type Browser, type Locator, type Page } from "@playwright/test";
import pg from "pg";
import sharp from "sharp";
import { signIn } from "../support";

export { expect };
export type { Locator, Page };

const IMAGES = path.resolve("src/modules/guide/images");
const TAKE_PICTURES = process.env.GUIDE_PICTURES === "1";
const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 };
const PHONE = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

export type DemoUser = "admin" | "leader_demo" | "member_demo" | "alumni_demo" | "guest_demo" | "waiting_demo";
type Session = Awaited<ReturnType<Awaited<ReturnType<Browser["newContext"]>>["storageState"]>>;

type Mark = Locator | [target: Locator, side: "left" | "right" | "above" | "below" | "inside"];
export type ShotOptions = {
  /** What the picture is about: these elements and some space around them. Default: the whole window. */
  focus?: Locator | Locator[];
  /** Space around `focus` in CSS pixels (24). Use 0 for `#main-content`, which has its own. */
  pad?: number;
  /** A ring and a number on the element each step uses. The key is the number of the step. */
  marks?: Record<number, Mark>;
  /** A taller window, when the subject doesn't fit into 800 (phone: 780) pixels. */
  height?: number;
};

/** Runs SQL on the demo database and returns the rows. */
export type Sql = <Row extends pg.QueryResultRow = pg.QueryResultRow>(text: string, values?: unknown[]) => Promise<Row[]>;

type Tools = {
  /** A page of this person, already signed in; `null` is a visitor. `phone` gives a small touch screen. */
  as: (user: DemoUser | null, options?: { phone?: boolean }) => Promise<Page>;
  /** Carries out step `number` of the guide. Every step needs one. */
  step: (number: number, action: () => Promise<unknown>) => Promise<void>;
  /** The picture `<chapter>-<topic>-<name>.webp`. */
  shot: (page: Page, name: string, options?: ShotOptions) => Promise<void>;
  /** SQL for preparing or cleaning up what the task needs (demo data only). */
  sql: Sql;
};

function databaseUrl(): string {
  const url = process.env.DATABASE_URL ?? "";
  if (!/^postgres(ql)?:\/\/[^/]*@?(localhost|127\.0\.0\.1)(:\d+)?\/civic_guide\w*(\?|$)/.test(url)) {
    throw new Error("The guide only runs against a local civic_guide database. Use `npm run guide`.");
  }
  return url;
}

/** Pictures show usernames like those of real members. */
const USERNAMES: Record<string, string> = { leader_demo: "leo_k", member_demo: "maya_r", alumni_demo: "ava_t", guest_demo: "rosa_p", waiting_demo: "ben_s" };

const passwordOf = (user: DemoUser) => (user === "admin" ? process.env.SEED_ADMIN_PASSWORD : process.env.SEED_DEMO_PASSWORD);

/** `walk("id of the task", async ({ as, step, shot, sql }) => { … })` */
export const walk = base.extend<Tools, { sessions: Map<DemoUser, Session>; database: pg.Client }>({
  sessions: [async ({}, provide) => provide(new Map()), { scope: "worker" }],
  database: [
    async ({}, provide) => {
      const client = new pg.Client({ connectionString: databaseUrl() });
      await client.connect();
      await provide(client);
      await client.end();
    },
    { scope: "worker" },
  ],
  sql: async ({ database }, provide) => provide(async (text, values) => (await database.query(text, values)).rows),
  step: async ({}, provide) => provide(async (number, action) => base.step(`Step ${number}`, async () => void (await action()))),
  as: async ({ browser, baseURL, sessions }, provide) => {
    const contexts: { close: () => Promise<void> }[] = [];
    await provide(async (user, { phone = false } = {}) => {
      const look = { ...(phone ? PHONE : DESKTOP), baseURL, colorScheme: "light" as const, reducedMotion: "reduce" as const };
      if (user && !sessions.has(user)) {
        const context = await browser.newContext(look);
        await signIn(await context.newPage(), user, passwordOf(user));
        sessions.set(user, await context.storageState());
        await context.close();
      }
      const context = await browser.newContext({ ...look, storageState: user ? sessions.get(user) : undefined });
      contexts.push(context);
      return context.newPage();
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
  shot: async ({}, provide, info) => {
    const topic = path.basename(info.file, ".spec.ts");
    await provide(async (page, name, options = {}) => {
      const picture = await takePicture(page, options);
      if (TAKE_PICTURES) await sharp(picture).webp({ quality: 82, effort: 6 }).toFile(path.join(IMAGES, `${topic}-${name}.webp`));
    });
  },
});

async function takePicture(page: Page, { focus, pad = 24, marks = {}, height }: ShotOptions): Promise<Buffer> {
  const size = page.viewportSize()!;
  if (height) await page.setViewportSize({ width: size.width, height });
  const window = page.viewportSize()!;
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForLoadState("networkidle");
  const subjects = [focus ?? []].flat();
  if (subjects.length) await subjects[0].first().scrollIntoViewIfNeeded();
  const renamed = await page.evaluateHandle((names) => {
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const changed: [text: Text, before: string][] = [];
    while (texts.nextNode()) {
      const text = texts.currentNode as Text;
      if (!/_demo\b/.test(text.data)) continue;
      changed.push([text, text.data]);
      text.data = text.data.replace(/\w+_demo\b/g, (name) => names[name] ?? name);
    }
    return changed;
  }, USERNAMES);
  // Toasts come and go; a guide shows the page itself.
  const withoutToasts = await page.addStyleTag({ content: "[data-sonner-toaster] { visibility: hidden !important; }" });

  const rings = await Promise.all(
    Object.entries(marks).map(async ([number, mark]) => {
      const [target, side] = Array.isArray(mark) ? mark : [mark, "left" as const];
      const box = await target.first().boundingBox();
      if (!box) throw new Error(`Mark ${number} isn't on the page.`);
      if (box.y + box.height < 0 || box.y > window.height) throw new Error(`Mark ${number} is outside the window. Use \`height\` or scroll to it.`);
      return { number, box, side };
    }),
  );
  const overlay = await page.evaluateHandle((items) => {
    const layer = document.createElement("div");
    layer.style.cssText = "position:fixed;inset:0;z-index:2147483647;pointer-events:none;font-family:system-ui,sans-serif";
    const [gap, radius] = [5, 15];
    for (const { number, box, side } of items) {
      const ring = document.createElement("div");
      ring.style.cssText = `position:absolute;left:${box.x - gap}px;top:${box.y - gap}px;width:${box.width + 2 * gap}px;height:${box.height + 2 * gap}px;border:3px solid #b4442e;border-radius:14px;box-shadow:0 0 0 2px #fff`;
      const middle = box.y + box.height / 2;
      const [x, y] = {
        // Outside the ring, so the circle never covers the first letters.
        left: [box.x - gap - 9, box.height > 70 ? box.y - gap : middle],
        right: [box.x + box.width + gap + 9, box.height > 70 ? box.y - gap : middle],
        above: [box.x + box.width / 2, box.y - gap - 9],
        below: [box.x + box.width / 2, box.y + box.height + gap + 9],
        inside: [box.x + radius + 4, box.y + radius + 4],
      }[side];
      const badge = document.createElement("div");
      const keep = (value: number, max: number) => Math.min(Math.max(value, radius + 3), max - radius - 3);
      badge.style.cssText = `position:absolute;left:${keep(x, innerWidth) - radius}px;top:${keep(y, innerHeight) - radius}px;width:${2 * radius}px;height:${2 * radius}px;border-radius:50%;background:#b4442e;color:#fff;border:2px solid #fff;box-sizing:border-box;display:grid;place-items:center;font-size:15px;font-weight:700;line-height:1`;
      badge.textContent = number;
      layer.append(ring, badge);
    }
    document.body.append(layer);
    return layer;
  }, rings);

  let clip: { x: number; y: number; width: number; height: number } | undefined;
  if (subjects.length) {
    const boxes = await Promise.all(subjects.map((subject) => subject.first().boundingBox()));
    const seen = boxes.map((box, index) => {
      if (!box) throw new Error(`Focus ${index + 1} isn't on the page.`);
      return box;
    });
    const left = Math.max(0, Math.min(...seen.map((box) => box.x)) - pad);
    const top = Math.max(0, Math.min(...seen.map((box) => box.y)) - pad);
    const right = Math.min(window.width, Math.max(...seen.map((box) => box.x + box.width)) + pad);
    const bottom = Math.min(window.height, Math.max(...seen.map((box) => box.y + box.height)) + pad);
    clip = { x: left, y: top, width: right - left, height: bottom - top };
  }
  const picture = await page.screenshot({ clip, animations: "disabled", type: "png" });
  await overlay.evaluate((layer) => layer.remove());
  await renamed.evaluate((changed) => changed.forEach(([text, before]) => void (text.data = before)));
  await withoutToasts.evaluate((style) => (style as unknown as Element).remove());
  if (height) await page.setViewportSize(size);
  return picture;
}
