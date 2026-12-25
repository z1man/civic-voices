/**
 * Checks the user guide (src/modules/guide) against the real site and takes its pictures.
 *
 *   npm run guide -- fresh            create the database civic_guide with the demo accounts and content
 *   npm run guide -- check [topic…]   carry out every task (or only those of "students-classes" and so on)
 *   npm run guide -- pictures [topic…]   the same, and save the pictures
 *
 * It needs the local Postgres and a production build of the site that runs on this database:
 *   npm run build && DATABASE_URL=…/civic_guide BETTER_AUTH_URL=http://localhost:3100 npx next start -p 3100
 * GUIDE_DATABASE (civic_guide…) and E2E_BASE_URL choose another pair, so several people can work at the same time.
 */
import { spawnSync } from "node:child_process";
import nextEnv from "@next/env";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd());
const [command, ...topics] = process.argv.slice(2);
const base = new URL(process.env.DATABASE_URL ?? "postgres://localhost/none");
if (!["localhost", "127.0.0.1"].includes(base.hostname)) throw new Error("DATABASE_URL must point to a local database.");
const name = process.env.GUIDE_DATABASE ?? "civic_guide";
if (!/^civic_guide\w*$/.test(name)) throw new Error("GUIDE_DATABASE must start with civic_guide.");
const guide = new URL(base);
guide.pathname = `/${name}`;
const env = {
  ...process.env,
  DATABASE_URL: guide.toString(),
  E2E_BASE_URL: process.env.E2E_BASE_URL ?? "http://localhost:3100",
  ...(command === "pictures" ? { GUIDE_PICTURES: "1" } : {}),
};

function run(line) {
  const { status } = spawnSync(line, { env, stdio: "inherit", shell: true });
  if (status !== 0) process.exit(status ?? 1);
}

if (command === "fresh") {
  const server = new pg.Client({ connectionString: base.toString() });
  await server.connect();
  // The running site reconnects by itself.
  await server.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await server.query(`CREATE DATABASE ${name}`);
  await server.end();
  run("npx tsx scripts/migrate.ts");
  run("npx tsx --conditions=react-server scripts/seed.ts");
} else if (command === "check" || command === "pictures") {
  const files = topics.map((topic) => `e2e/guide/${topic}.spec.ts`).join(" ");
  run(`npx playwright test -c playwright.guide.config.ts ${files}`);
} else {
  console.error("Use: npm run guide -- fresh | check [topic…] | pictures [topic…]");
  process.exit(1);
}
