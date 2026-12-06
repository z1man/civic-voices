#!/usr/bin/env node
/**
 * Civic Voices feedback CLI — how the AI dev assistant (or a human) reads and answers member feedback.
 *
 *   npm run feedback -- list                       open feedback on production
 *   npm run feedback -- --env local list --status all
 *   npm run feedback -- show 12
 *   npm run feedback -- reply 12 --file reply.md [--status in_progress] [--internal]
 *   npm run feedback -- status 12 done --message "The fix is live. Thanks!"
 *   npm run feedback -- draft-update --title "…" --kind fixed --file post.md --items 12,15
 *   npm run feedback -- new-token                  print a fresh token + the SHA-256 the server needs
 *
 * Config: env vars CIVIC_AGENT_API_URL + CIVIC_AGENT_API_TOKEN, or %USERPROFILE%/.civic-voices/agent-api.json:
 *   { "prod": { "url": "https://…", "token": "…" }, "local": { "url": "http://localhost:3000", "token": "…" } }
 * `--env local` also falls back to AGENT_API_TOKEN in .env.local. No dependencies (Node 24+).
 */
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const STATUSES = ["new", "acknowledged", "planned", "in_progress", "done", "declined"];
const VIEWS = ["open", "new", "needs-reply", "done", "closed", "all"];
const KINDS = ["bug", "idea", "content", "other"];
const UPDATE_KINDS = ["new", "improved", "fixed"];

const HELP = `Civic Voices feedback CLI

Usage: npm run feedback -- [--env prod|local] [--json] <command> [options]

Commands
  list [--status ${VIEWS.join("|")}] [--kind ${KINDS.join("|")}] [--since ISO] [--limit N]
  show <number>
  reply <number> (--message TEXT | --file PATH | --stdin) [--internal] [--status STATUS]
  status <number> <${STATUSES.join("|")}> [--message TEXT | --file PATH]
  updates
  draft-update --title TEXT --kind ${UPDATE_KINDS.join("|")} (--message TEXT | --file PATH | --stdin) [--items 12,15]
  new-token

Replies are labeled "AI dev assistant" and notify the member (internal notes don't).
Update posts are always drafts until an admin publishes them.`;

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  const booleans = new Set(["json", "internal", "stdin", "help"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    const [key, inline] = arg.slice(2).split(/=(.*)/s, 2);
    if (booleans.has(key)) flags[key] = inline === undefined ? true : inline !== "false";
    else if (inline !== undefined) flags[key] = inline;
    else if (i + 1 < argv.length) flags[key] = argv[++i];
    else throw new Error(`--${key} needs a value.`);
  }
  return { positional, flags };
}

function readDotEnvToken() {
  const path = join(process.cwd(), ".env.local");
  if (!existsSync(path)) return undefined;
  const line = readFileSync(path, "utf8").split(/\r?\n/).find((row) => row.startsWith("AGENT_API_TOKEN="));
  return line?.slice("AGENT_API_TOKEN=".length).trim() || undefined;
}

function loadConfig(envName) {
  const file = join(homedir(), ".civic-voices", "agent-api.json");
  const profiles = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const profile = profiles[envName] ?? {};
  const url = process.env.CIVIC_AGENT_API_URL ?? profile.url ?? (envName === "local" ? "http://localhost:3000" : undefined);
  const token = process.env.CIVIC_AGENT_API_TOKEN ?? profile.token ?? (envName === "local" ? readDotEnvToken() : undefined);
  if (!url || !token) {
    throw new Error(`No ${envName} API config. Set CIVIC_AGENT_API_URL/CIVIC_AGENT_API_TOKEN or add "${envName}" to ${file}.`);
  }
  return { url, token };
}

async function call(config, method, path, body) {
  const response = await fetch(new URL(path, config.url), {
    method,
    redirect: "manual",
    headers: { authorization: `Bearer ${config.token}`, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text.slice(0, 200) };
  }
  if (!response.ok) throw new Error(`${response.status} ${data.error ?? response.statusText}`);
  return data;
}

async function readMessage(flags, { required = true } = {}) {
  if (typeof flags.message === "string") return flags.message;
  if (typeof flags.file === "string") return readFileSync(flags.file, "utf8");
  if (flags.stdin) {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return Buffer.concat(chunks).toString("utf8");
  }
  if (required) throw new Error("Pass the text with --message, --file or --stdin.");
  return "";
}

function number(value) {
  if (!/^\d{1,10}$/.test(value ?? "")) throw new Error("Pass a feedback number, e.g. 12.");
  return Number(value);
}

const when = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" }) : "—");

function printList(items) {
  if (!items.length) return console.log("No feedback matches.");
  for (const item of items) {
    const marks = [item.needsReply ? "NEEDS REPLY" : null, item.agentReplied ? "ai-replied" : null, item.flags.length ? `flags:${item.flags.join("+")}` : null].filter(Boolean);
    console.log(`#${item.number}  [${item.status}] ${item.kind}  ${item.title}`);
    console.log(`     ${item.author.alias} · ${item.replyCount} msg · last ${when(item.lastActivityAt)}${item.pagePath ? ` · ${item.pagePath}` : ""}${marks.length ? ` · ${marks.join(" · ")}` : ""}`);
  }
}

function printItem(item) {
  console.log(`#${item.number} ${item.title}`);
  console.log(`status: ${item.status} · kind: ${item.kind} · from: ${item.author.alias} (${item.author.role}) · sent ${when(item.createdAt)}`);
  if (item.pagePath) console.log(`page: ${item.pagePath}`);
  const context = Object.entries(item.context ?? {}).map(([key, value]) => `${key}=${value}`);
  if (context.length) console.log(`context: ${context.join(" · ")}`);
  if (item.flags.length) console.log(`filter flags: ${item.flags.join(", ")}`);
  console.log(`\n${item.body}\n`);
  for (const reply of item.replies) {
    const marks = [reply.internal ? "internal" : null, reply.hidden ? "HIDDEN" : null, reply.statusTo ? `→ ${reply.statusTo}` : null].filter(Boolean);
    console.log(`--- ${reply.from} · ${when(reply.createdAt)}${marks.length ? ` · ${marks.join(" · ")}` : ""}`);
    if (reply.body) console.log(reply.body);
  }
  if (item.updates.length) console.log(`\nupdates: ${item.updates.map((update) => `${update.title} (${update.status})`).join("; ")}`);
}

async function main(argv) {
  const { positional, flags } = parseArgs(argv);
  const [command, ...rest] = positional;
  if (!command || flags.help || command === "help") return console.log(HELP);

  if (command === "new-token") {
    const token = `cvagent_${randomBytes(32).toString("hex")}`;
    console.log(`token:  ${token}`);
    console.log(`sha256: ${createHash("sha256").update(token, "utf8").digest("hex")}`);
    console.log("Give the server only the sha256 (AGENT_API_TOKEN_SHA256). Keep the token in agent-api.json.");
    return;
  }

  const envName = flags.env ?? "prod";
  if (!["prod", "local"].includes(envName)) throw new Error("--env must be prod or local.");
  const config = loadConfig(envName);
  const out = (data, print) => (flags.json ? console.log(JSON.stringify(data, null, 2)) : print(data));

  switch (command) {
    case "list": {
      const view = flags.status ?? "open";
      if (!VIEWS.includes(view)) throw new Error(`--status must be one of ${VIEWS.join(", ")}.`);
      if (flags.kind && !KINDS.includes(flags.kind)) throw new Error(`--kind must be one of ${KINDS.join(", ")}.`);
      const query = new URLSearchParams({ status: view });
      if (flags.kind) query.set("kind", flags.kind);
      if (flags.since) query.set("since", flags.since);
      if (flags.limit) query.set("limit", flags.limit);
      return out(await call(config, "GET", `/api/agent/feedback?${query}`), (data) => printList(data.items));
    }
    case "show":
      return out(await call(config, "GET", `/api/agent/feedback/${number(rest[0])}`), (data) => printItem(data.item));
    case "reply": {
      const n = number(rest[0]);
      if (flags.status && !STATUSES.includes(flags.status)) throw new Error(`--status must be one of ${STATUSES.join(", ")}.`);
      const body = await readMessage(flags);
      const data = await call(config, "POST", `/api/agent/feedback/${n}/replies`, { body, internal: !!flags.internal, status: flags.status });
      return out(data, () => console.log(`${flags.internal ? "Internal note saved on" : "Replied to"} #${n} (status: ${data.reply.status}).`));
    }
    case "status": {
      const n = number(rest[0]);
      if (!STATUSES.includes(rest[1])) throw new Error(`Status must be one of ${STATUSES.join(", ")}.`);
      const note = await readMessage(flags, { required: false });
      const data = await call(config, "PATCH", `/api/agent/feedback/${n}`, { status: rest[1], note });
      return out(data, () => console.log(`#${n} is now ${data.item.status}.`));
    }
    case "updates":
      return out(await call(config, "GET", "/api/agent/updates"), (data) => {
        if (!data.updates.length) return console.log("No updates yet.");
        for (const update of data.updates) {
          console.log(`[${update.status}] ${update.kind}  ${update.title}  (${update.items.map((item) => `#${item.number}`).join(", ") || "no linked feedback"})`);
        }
      });
    case "draft-update": {
      if (!flags.title) throw new Error("Pass --title.");
      if (!UPDATE_KINDS.includes(flags.kind)) throw new Error(`--kind must be one of ${UPDATE_KINDS.join(", ")}.`);
      const items = flags.items ? String(flags.items).split(",").map((value) => number(value.trim())) : [];
      const body = await readMessage(flags);
      const data = await call(config, "POST", "/api/agent/updates", { title: flags.title, body, kind: flags.kind, items });
      return out(data, () => console.log(`Draft saved (${data.update.id}). An admin publishes it from /admin/feedback/updates.`));
    }
    default:
      throw new Error(`Unknown command "${command}". Run with --help.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`feedback: ${error.message}`);
    process.exitCode = 1;
  });
}
