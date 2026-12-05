/**
 * Bundles the TypeScript maintenance scripts (migrate, seed) into standalone ESM files
 * for the production container, so the runtime image needs no TypeScript tooling.
 *
 *   node scripts/build-scripts.mjs   → dist-scripts/migrate.mjs, dist-scripts/seed.mjs
 */
import { build } from "esbuild";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

await build({
  absWorkingDir: root,
  entryPoints: { migrate: "scripts/migrate.ts", seed: "scripts/seed.ts" },
  outdir: "dist-scripts",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  // `server-only` resolves to an empty module under the react-server condition.
  conditions: ["react-server"],
  tsconfig: "tsconfig.json",
  external: ["pg-native", "@electric-sql/pglite", "drizzle-kit", "next/headers", "next/navigation", "next/cache"],
  banner: {
    // Allow bundled CommonJS dependencies to use require/__dirname in ESM output.
    js: "import { createRequire as __cr } from 'node:module'; import { fileURLToPath as __fu } from 'node:url'; import __p from 'node:path'; const require = __cr(import.meta.url); const __filename = __fu(import.meta.url); const __dirname = __p.dirname(__filename);",
  },
  logLevel: "info",
});
