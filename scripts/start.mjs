/**
 * Production container entrypoint:
 *   1. apply database migrations (advisory-locked, safe with multiple replicas)
 *   2. run idempotent seeds (bootstrap admin + real content; no demo users in production)
 *   3. start the Next.js standalone server
 * Set RUN_MIGRATIONS=false / RUN_SEED=false to skip steps.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";

const here = import.meta.dirname;

function run(script) {
  const started = Date.now();
  const result = spawnSync(process.execPath, [path.join(here, script)], { stdio: "inherit", env: process.env });
  if (result.status !== 0) {
    console.error(`[start] ${script} failed with exit code ${result.status}`);
    process.exit(result.status ?? 1);
  }
  console.log(`[start] ${script} finished in ${Date.now() - started}ms`);
}

if (process.env.RUN_MIGRATIONS !== "false") run("migrate.mjs");
if (process.env.RUN_SEED !== "false") run("seed.mjs");

await import(path.join(here, "..", "server.js"));
