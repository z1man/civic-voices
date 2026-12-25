import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * Vitest: unit + PGlite DB tests in `src/**\/__tests__/**`.
 * - `*.test.ts`  → node environment ("node" project; the DB schema SQL is prepared once by global-setup)
 * - `*.test.tsx` → jsdom environment ("dom" project) for React components
 * - `@/…` paths come from tsconfig.json; `server-only` is stubbed; `@/db` resolves to the swappable
 *   test database (src/test/db-module.ts). See src/test/README.md.
 */
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: [
      { find: /^server-only$/, replacement: fromRoot("./src/test/server-only.ts") },
      { find: /^@\/db$/, replacement: fromRoot("./src/test/db-module.ts") },
    ],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/__tests__/**/*.test.ts"],
          globalSetup: ["./src/test/global-setup.ts"],
          testTimeout: 20_000,
          // Each file starts by compiling PGlite, which takes long on a busy machine.
          hookTimeout: 120_000,
        },
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["src/**/__tests__/**/*.test.tsx"],
          setupFiles: ["./src/test/dom-setup.ts"],
          testTimeout: 20_000,
        },
      },
    ],
  },
});
