/** Generate CREATE statements for the full app schema with drizzle-kit (no database needed). */
export async function schemaStatements(): Promise<string[]> {
  const [{ generateDrizzleJson, generateMigration }, schema] = await Promise.all([
    import("drizzle-kit/api"),
    import("../db/schema"),
  ]);
  const empty = generateDrizzleJson({});
  const current = generateDrizzleJson(schema as Record<string, unknown>);
  return generateMigration(empty, current);
}
