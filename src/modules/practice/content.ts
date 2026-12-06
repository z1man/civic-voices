import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { quizDefinitionSchema } from "./validation";

export function loadQuizContent() {
  const directory = join(process.cwd(), "content", "quizzes");
  return readdirSync(directory).filter((file) => file.endsWith(".json")).sort().map((file) => {
    const input: unknown = JSON.parse(readFileSync(join(directory, file), "utf8"));
    const quiz = quizDefinitionSchema.parse(input);
    if (file !== `${quiz.slug}.json`) throw new Error(`Quiz slug does not match its content file: ${file}`);
    return quiz;
  });
}
