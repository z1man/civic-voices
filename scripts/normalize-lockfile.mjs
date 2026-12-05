/**
 * Rewrites package-lock.json `resolved` URLs from private/proxy npm feeds to the public
 * npm registry, so CI and Docker builds can install from registry.npmjs.org.
 * Tarballs (and integrity hashes) are identical. Run after installing dependencies:
 *
 *   node scripts/normalize-lockfile.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../package-lock.json", import.meta.url);
const text = readFileSync(file, "utf8");
const pattern = /"resolved": "https:\/\/[^"]*?\/npm\/registry\/(?<rest>[^"]+)"/g;
let count = 0;
const out = text.replace(pattern, (_m, rest) => {
  count++;
  return `"resolved": "https://registry.npmjs.org/${rest}"`;
});
const proxy = /"resolved": "https:\/\/packagefeedproxy\.microsoft\.io\/npm\/(?<rest>[^"]+)"/g;
const final = out.replace(proxy, (_m, rest) => {
  count++;
  return `"resolved": "https://registry.npmjs.org/${rest}"`;
});
writeFileSync(file, final);
console.log(`normalized ${count} resolved URLs`);
