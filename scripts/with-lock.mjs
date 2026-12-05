#!/usr/bin/env node
/**
 * Run a command while holding a named, cross-process lock (so parallel agents don't
 * run heavy or conflicting jobs at the same time).
 *
 *   node scripts/with-lock.mjs <lock-name> -- <command> [args...]
 */
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const [name, sep, ...cmd] = process.argv.slice(2);
if (!name || sep !== "--" || cmd.length === 0) {
  console.error("usage: node scripts/with-lock.mjs <lock-name> -- <command> [args...]");
  process.exit(2);
}

const lockDir = path.resolve(".locks", name);
const STALE_MS = 15 * 60 * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function acquire() {
  mkdirSync(path.dirname(lockDir), { recursive: true });
  let waited = 0;
  for (;;) {
    try {
      mkdirSync(lockDir);
      writeFileSync(path.join(lockDir, "owner"), `${process.pid} ${new Date().toISOString()} ${cmd.join(" ")}`);
      return;
    } catch {
      try {
        if (Date.now() - statSync(lockDir).mtimeMs > STALE_MS) {
          rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
      } catch {
        continue;
      }
      if (waited % 15000 === 0) console.error(`[with-lock] waiting for "${name}" lock...`);
      await sleep(1000);
      waited += 1000;
    }
  }
}

const release = () => rmSync(lockDir, { recursive: true, force: true });

await acquire();
const child = spawn(cmd.join(" "), { stdio: "inherit", shell: true });
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    child.kill(sig);
    release();
    process.exit(130);
  });
}
child.on("exit", (code) => {
  release();
  process.exit(code ?? 1);
});
