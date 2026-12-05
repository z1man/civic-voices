import type { TestProject } from "vitest/node";

/**
 * Vitest global setup: turn the full Drizzle schema (`src/db/schema/index.ts`, which re-exports every
 * module's tables) into CREATE statements once per run and hand them to the test workers, so
 * `createTestDb()` doesn't have to load drizzle-kit in every test file.
 */
export default async function setup(project: TestProject): Promise<void> {
  const { schemaStatements } = await import("./schema-sql");
  project.provide("dbSchemaStatements", await schemaStatements());
}

declare module "vitest" {
  export interface ProvidedContext {
    dbSchemaStatements: string[];
  }
}
